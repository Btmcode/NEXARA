import { db } from "@/lib/db";
import { requireUser } from "@/lib/auth";
import { apiOk, handleRoute } from "@/lib/api";
import { accruePods } from "@/lib/billing";

export async function GET() {
  return handleRoute(async () => {
    const user = await requireUser();
    await accruePods(user.id);

    const [spent, deposited, activePods, recentTxs] = await Promise.all([
      db.transaction.aggregate({
        where: { userId: user.id, type: "USAGE", status: "COMPLETED" },
        _sum: { grossAmount: true, commissionAmount: true },
      }),
      db.transaction.aggregate({
        where: { userId: user.id, type: "TOPUP", status: "COMPLETED" },
        _sum: { amount: true },
      }),
      db.pod.findMany({
        where: { userId: user.id, status: "RUNNING", terminatedAt: null },
        select: { pricePerHour: true, name: true, lastAccruedAt: true },
      }),
      db.transaction.findMany({
        where: { userId: user.id },
        orderBy: { createdAt: "desc" },
        take: 8,
      }),
    ]);

    const fresh = await db.user.findUnique({ where: { id: user.id }, select: { balance: true } });

    const burnPerHour = activePods.reduce((acc, p) => acc + p.pricePerHour, 0);
    const liveSeconds = activePods.map((p) =>
      Math.floor((Date.now() - p.lastAccruedAt.getTime()) / 1000)
    );
    const pendingUsage = activePods.reduce(
      (acc, p, i) => acc + (p.pricePerHour * liveSeconds[i]) / 3600,
      0
    );

    return apiOk({
      balance: fresh?.balance ?? user.balance,
      totalSpent: Math.round((spent._sum.grossAmount ?? 0) * 10000) / 10000,
      commissionPaid: Math.round((spent._sum.commissionAmount ?? 0) * 10000) / 10000,
      totalDeposited: Math.round((deposited._sum.amount ?? 0) * 10000) / 10000,
      activePods: activePods.length,
      burnPerHour: Math.round(burnPerHour * 10000) / 10000,
      pendingUsage: Math.round(pendingUsage * 10000) / 10000,
      recentTransactions: recentTxs,
    });
  });
}
