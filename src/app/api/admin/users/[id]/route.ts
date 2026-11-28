import { NextRequest } from "next/server";
import { db } from "@/lib/db";
import { requireAdmin } from "@/lib/auth";
import { apiFail, apiOk, handleRoute } from "@/lib/api";
import { adminUpdateUserSchema, zodMessage } from "@/lib/validators";
import { logSecurityEvent } from "@/lib/audit";
import { clientIp } from "@/lib/rate-limit";
import { toMicros, formatUsd } from "@/contracts/money";

export async function PATCH(
  req: NextRequest,
  ctx: { params: Promise<{ id: string }> }
) {
  return handleRoute(async () => {
    const admin = await requireAdmin();
    const { id } = await ctx.params;
    const ip = clientIp(req.headers);

    const body = await req.json().catch(() => null);
    const parsed = adminUpdateUserSchema.safeParse(body);
    if (!parsed.success) {
      return apiFail(zodMessage(parsed.error), 422);
    }

    const target = await db.user.findUnique({ where: { id } });
    if (!target) {
      return apiFail("User not found", 404);
    }

    if (target.id === admin.id && parsed.data.role === "USER") {
      return apiFail("You cannot demote your own admin account", 400);
    }
    if (target.id === admin.id && parsed.data.status === "SUSPENDED") {
      return apiFail("You cannot suspend your own account", 400);
    }

    let finalBalance: bigint | null = null;
    if (parsed.data.balance !== undefined) {
      const newMicros = toMicros(parsed.data.balance);
      const delta = newMicros - target.balance;
      if (delta !== 0n) {
        // reason is enforced by the schema whenever balance is present
        const reason = parsed.data.reason as string;
        const magnitude = delta > 0n ? delta : -delta;
        const [creditSide, debitSide] =
          delta > 0n
            ? (["USER_BALANCE", "GATEWAY_CLEARING"] as const)
            : (["GATEWAY_CLEARING", "USER_BALANCE"] as const);

        const updated = await db.$transaction(async (tx) => {
          const u = await tx.user.update({
            where: { id },
            data: { balance: { increment: delta } },
          });
          const txRow = await tx.transaction.create({
            data: {
              userId: target.id,
              type: "ADJUSTMENT",
              status: "SUCCEEDED",
              amountMicros: delta,
              balanceAfterMicros: u.balance,
              description: `Manual balance adjustment by admin (${admin.email}): ${reason}`,
            },
          });
          await tx.ledgerEntry.createMany({
            data: [
              {
                transactionId: txRow.id,
                account: debitSide,
                direction: "DEBIT",
                amountMicros: magnitude,
              },
              {
                transactionId: txRow.id,
                account: creditSide,
                direction: "CREDIT",
                amountMicros: magnitude,
              },
            ],
          });
          return u;
        });
        finalBalance = updated.balance;
      } else {
        finalBalance = target.balance;
      }
    }

    const data: { role?: "USER" | "ADMIN"; status?: "ACTIVE" | "SUSPENDED" } = {};
    if (parsed.data.role !== undefined) data.role = parsed.data.role;
    if (parsed.data.status !== undefined) data.status = parsed.data.status;

    const updated = await db.user.update({ where: { id }, data });

    await logSecurityEvent({
      userId: admin.id,
      action: "admin.user.update",
      severity: "INFO",
      ip,
      userAgent: req.headers.get("user-agent") ?? "",
      detail: `Admin ${admin.email} updated ${target.email}: ${JSON.stringify({
        role: parsed.data.role,
        status: parsed.data.status,
        balance: parsed.data.balance !== undefined ? formatUsd(toMicros(parsed.data.balance)) : undefined,
        reason: parsed.data.reason,
      })}`,
    });

    return apiOk({
      user: {
        id: updated.id,
        email: updated.email,
        role: updated.role,
        status: updated.status,
        balance: finalBalance ?? updated.balance,
      },
    });
  });
}
