import { db } from "@/lib/db";
import { requireUser } from "@/lib/auth";
import { apiOk, handleRoute } from "@/lib/api";
import { accruePods, pendingMicros } from "@/lib/billing";

export async function GET() {
  return handleRoute(async () => {
    const user = await requireUser();
    await accruePods(user.id);

    const [usageAgg, depositAgg, activePods, recentTxs] = await Promise.all([
      db.usageRecord.aggregate({
        where: { userId: user.id, billed: true },
        _sum: { grossMicros: true, commissionMicros: true },
      }),
      db.transaction.aggregate({
        where: { userId: user.id, type: "DEPOSIT", status: "SUCCEEDED" },
        _sum: { amountMicros: true },
      }),
      db.pod.findMany({
        where: { userId: user.id, status: "RUNNING", terminatedAt: null },
        select: {
          listedPriceMicros: true,
          accruedCostMicros: true,
          accruedSeconds: true,
          lastAccrualAt: true,
        },
      }),
      db.transaction.findMany({
        where: { userId: user.id },
        orderBy: { createdAt: "desc" },
        take: 8,
      }),
    ]);

    const fresh = await db.user.findUnique({
      where: { id: user.id },
      select: { balance: true },
    });

    let burnPerHour = 0n;
    let pendingUsage = 0n;
    for (const p of activePods) {
      burnPerHour += p.listedPriceMicros;
      pendingUsage += pendingMicros(p);
    }

    return apiOk({
      balance: fresh?.balance ?? 0n,
      totalSpent: usageAgg._sum.grossMicros ?? 0n,
      commissionPaid: usageAgg._sum.commissionMicros ?? 0n,
      totalDeposited: depositAgg._sum.amountMicros ?? 0n,
      activePods: activePods.length,
      burnPerHour,
      pendingUsage,
      recentTransactions: recentTxs,
    });
  });
}
