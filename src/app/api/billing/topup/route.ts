import { NextRequest } from "next/server";
import { Prisma } from "@prisma/client";
import { db } from "@/lib/db";
import { requireUser } from "@/lib/auth";
import { apiFail, apiOk, handleRoute } from "@/lib/api";
import { topupSchema, zodMessage } from "@/lib/validators";
import { rateLimit, clientIp } from "@/lib/rate-limit";
import { logSecurityEvent } from "@/lib/audit";
import { getSettings } from "@/lib/settings";
import { toMicros, formatUsd } from "@/contracts/money";
import { NR, nrMessage } from "@/contracts/errors";

const TOPUP_DESCRIPTION = "Credit card deposit (simulated sandbox payment)";

export async function POST(req: NextRequest) {
  return handleRoute(async () => {
    const user = await requireUser();
    const ip = clientIp(req.headers);

    const rl = rateLimit(`topup:${user.id}`, 6, 10 * 60 * 1000);
    if (!rl.ok) {
      await logSecurityEvent({
        userId: user.id,
        action: "billing.topup.rate_limited",
        severity: "WARN",
        ip,
        userAgent: req.headers.get("user-agent") ?? "",
      });
      return apiFail("Too many top-up attempts. Try again later.", 429);
    }

    const ua = req.headers.get("user-agent") ?? "";

    if (process.env.DEMO_MODE !== "true") {
      await logSecurityEvent({
        userId: user.id,
        action: "billing.topup.failed",
        severity: "WARN",
        ip,
        userAgent: ua,
        detail: "Top-up refused: payments are disabled in this environment",
      });
      return apiFail(nrMessage(NR.PAYMENTS_DISABLED), 403, { code: NR.PAYMENTS_DISABLED });
    }

    const idempotencyKey = req.headers.get("Idempotency-Key")?.trim();
    if (!idempotencyKey || idempotencyKey.length > 128) {
      await logSecurityEvent({
        userId: user.id,
        action: "billing.topup.failed",
        severity: "WARN",
        ip,
        userAgent: ua,
        detail: "Top-up rejected: missing or oversized Idempotency-Key header",
      });
      return apiFail("Idempotency-Key header is required for top-up", 400);
    }

    const body = await req.json().catch(() => null);
    const parsed = topupSchema.safeParse(body);
    if (!parsed.success) {
      await logSecurityEvent({
        userId: user.id,
        action: "billing.topup.failed",
        severity: "WARN",
        ip,
        userAgent: ua,
        detail: `Top-up rejected: ${zodMessage(parsed.error)}`,
      });
      return apiFail(zodMessage(parsed.error), 422);
    }

    const settings = await getSettings();
    const minTopup = Number(settings.minTopup) || 5;
    if (parsed.data.amount < minTopup) {
      await logSecurityEvent({
        userId: user.id,
        action: "billing.topup.failed",
        severity: "WARN",
        ip,
        userAgent: ua,
        detail: `Top-up rejected: amount ${parsed.data.amount} below minimum $${minTopup.toFixed(2)}`,
      });
      return apiFail(
        nrMessage(NR.BELOW_MINIMUM_TOPUP, `minimum top-up amount is $${minTopup.toFixed(2)}`),
        422,
        { code: NR.BELOW_MINIMUM_TOPUP }
      );
    }
    const amountMicros = toMicros(parsed.data.amount);

    const replay = await db.transaction.findUnique({ where: { idempotencyKey } });
    if (replay) {
      if (replay.type !== "DEPOSIT" || replay.amountMicros !== amountMicros) {
        return apiFail(nrMessage(NR.IDEMPOTENCY_CONFLICT), 409, { code: NR.IDEMPOTENCY_CONFLICT });
      }
      const current = await db.user.findUniqueOrThrow({
        where: { id: user.id },
        select: { balance: true },
      });
      return apiOk({
        transactionId: replay.id,
        balance: current.balance,
        replayed: true,
      });
    }

    let created;
    try {
      created = await db.$transaction(async (tx) => {
        const updated = await tx.user.update({
          where: { id: user.id },
          data: { balance: { increment: amountMicros } },
        });
        const txRow = await tx.transaction.create({
          data: {
            userId: user.id,
            type: "DEPOSIT",
            status: "SUCCEEDED",
            amountMicros,
            balanceAfterMicros: updated.balance,
            idempotencyKey,
            description: TOPUP_DESCRIPTION,
          },
        });
        await tx.ledgerEntry.createMany({
          data: [
            {
              transactionId: txRow.id,
              account: "GATEWAY_CLEARING",
              direction: "DEBIT",
              amountMicros,
            },
            {
              transactionId: txRow.id,
              account: "USER_BALANCE",
              direction: "CREDIT",
              amountMicros,
            },
          ],
        });
        return txRow;
      });
    } catch (err) {
      if (err instanceof Prisma.PrismaClientKnownRequestError && err.code === "P2002") {
        const winner = await db.transaction.findUnique({ where: { idempotencyKey } });
        if (winner && winner.type === "DEPOSIT" && winner.amountMicros === amountMicros) {
          const current = await db.user.findUniqueOrThrow({
            where: { id: user.id },
            select: { balance: true },
          });
          return apiOk({ transactionId: winner.id, balance: current.balance, replayed: true });
        }
        return apiFail(nrMessage(NR.IDEMPOTENCY_CONFLICT), 409, { code: NR.IDEMPOTENCY_CONFLICT });
      }
      throw err;
    }

    await logSecurityEvent({
      userId: user.id,
      action: "billing.topup",
      severity: "INFO",
      ip,
      userAgent: req.headers.get("user-agent") ?? "",
      detail: `Top-up ${formatUsd(amountMicros)} — new balance ${formatUsd(created.balanceAfterMicros)}`,
    });

    return apiOk(
      {
        transactionId: created.id,
        balance: created.balanceAfterMicros,
        replayed: false,
      },
      201
    );
  });
}
