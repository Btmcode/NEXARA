import { NextRequest } from "next/server";
import { db } from "@/lib/db";
import { requireUser } from "@/lib/auth";
import { apiFail, apiOk, handleRoute } from "@/lib/api";
import { topupSchema } from "@/lib/validators";
import { rateLimit, clientIp } from "@/lib/rate-limit";
import { logSecurityEvent } from "@/lib/audit";
import { getSettings } from "@/lib/settings";

export async function POST(req: NextRequest) {
  return handleRoute(async () => {
    const user = await requireUser();
    const ip = clientIp(req.headers);

    const rl = rateLimit(`topup:${user.id}`, 6, 10 * 60 * 1000);
    if (!rl.ok) {
      await logSecurityEvent({
        userId: user.id,
        action: "billing.topup.rate_limited",
        severity: "WARNING",
        ip,
        userAgent: req.headers.get("user-agent") ?? "",
      });
      return apiFail("Too many top-up attempts. Try again later.", 429);
    }

    const body = await req.json().catch(() => null);
    const parsed = topupSchema.safeParse(body);
    if (!parsed.success) {
      return apiFail(parsed.error.issues[0]?.message || "Invalid input", 422);
    }
    const { amount } = parsed.data;

    const settings = await getSettings();
    const minTopup = Number(settings.minTopup) || 5;
    if (amount < minTopup) {
      return apiFail(`Minimum top-up amount is $${minTopup}`, 422);
    }

    const newBalance = Math.round((user.balance + amount) * 10000) / 10000;

    const tx = await db.$transaction(async (txClient) => {
      await txClient.user.update({
        where: { id: user.id },
        data: { balance: newBalance },
      });
      return txClient.transaction.create({
        data: {
          userId: user.id,
          type: "TOPUP",
          status: "COMPLETED",
          amount,
          description: "Credit card deposit (simulated sandbox payment)",
          balanceAfter: newBalance,
        },
      });
    });

    await logSecurityEvent({
      userId: user.id,
      action: "billing.topup",
      severity: "NOTICE",
      ip,
      userAgent: req.headers.get("user-agent") ?? "",
      detail: `Top-up $${amount.toFixed(2)} — new balance $${newBalance.toFixed(2)}`,
    });

    return apiOk({ transactionId: tx.id, balance: newBalance });
  });
}
