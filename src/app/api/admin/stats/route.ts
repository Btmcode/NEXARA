import { db } from "@/lib/db";
import { requireAdmin } from "@/lib/auth";
import { apiOk, handleRoute } from "@/lib/api";
import { accruePods } from "@/lib/billing";
import { getSettings } from "@/lib/settings";

export async function GET() {
  return handleRoute(async () => {
    await requireAdmin();
    await accruePods();

    const [
      userCount,
      activeUsers,
      runningPods,
      totalPods,
      gpuOfferCount,
      totalStock,
      usageAgg,
      topupAgg,
      topGpus,
      settings,
    ] = await Promise.all([
      db.user.count(),
      db.user.count({ where: { lastLoginAt: { gte: new Date(Date.now() - 30 * 24 * 3600 * 1000) } } }),
      db.pod.count({ where: { status: "RUNNING", terminatedAt: null } }),
      db.pod.count(),
      db.gpuOffer.count({ where: { status: "ACTIVE" } }),
      db.gpuOffer.aggregate({ _sum: { stock: true } }),
      db.usageRecord.aggregate({
        _sum: { grossAmount: true, commissionAmount: true, providerPayout: true },
        _count: true,
      }),
      db.transaction.aggregate({
        where: { type: "TOPUP", status: "COMPLETED" },
        _sum: { amount: true },
      }),
      db.usageRecord.groupBy({
        by: ["podId"],
        _sum: { grossAmount: true, commissionAmount: true },
        _count: true,
      }),
      getSettings(),
    ]);

    const usageRows = await db.usageRecord.findMany({
      where: { createdAt: { gte: new Date(Date.now() - 14 * 24 * 3600 * 1000) } },
      select: { createdAt: true, grossAmount: true, commissionAmount: true },
    });
    const dayMap = new Map<string, { gross: number; commission: number }>();
    for (const row of usageRows) {
      const day = row.createdAt.toISOString().slice(0, 10);
      const agg = dayMap.get(day) || { gross: 0, commission: 0 };
      agg.gross += row.grossAmount;
      agg.commission += row.commissionAmount;
      dayMap.set(day, agg);
    }
    const revenueByDay = [...dayMap.entries()]
      .sort(([a], [b]) => (a < b ? -1 : 1))
      .map(([day, agg]) => ({
        day,
        gross: Math.round(agg.gross * 10000) / 10000,
        commission: Math.round(agg.commission * 10000) / 10000,
      }));

    const podIds = topGpus.map((t) => t.podId);
    const pods = await db.pod.findMany({
      where: { id: { in: podIds } },
      include: { gpuOffer: true },
    });
    const podMap = new Map(pods.map((p) => [p.id, p]));

    const gpuRevenue = new Map<
      string,
      { name: string; gross: number; commission: number; jobs: number }
    >();
    for (const t of topGpus) {
      const pod = podMap.get(t.podId);
      const key = pod?.gpuOffer.name || "Unknown";
      const prev = gpuRevenue.get(key) || { name: key, gross: 0, commission: 0, jobs: 0 };
      prev.gross += t._sum.grossAmount ?? 0;
      prev.commission += t._sum.commissionAmount ?? 0;
      prev.jobs += t._count;
      gpuRevenue.set(key, prev);
    }
    const topGpuList = [...gpuRevenue.values()]
      .sort((a, b) => b.gross - a.gross)
      .slice(0, 8)
      .map((g) => ({
        ...g,
        gross: Math.round(g.gross * 10000) / 10000,
        commission: Math.round(g.commission * 10000) / 10000,
      }));

    return apiOk({
      users: { total: userCount, active30d: activeUsers },
      pods: { running: runningPods, total: totalPods },
      inventory: { offers: gpuOfferCount, totalGpus: totalStock._sum.stock ?? 0 },
      revenue: {
        grossVolume: Math.round((usageAgg._sum.grossAmount ?? 0) * 10000) / 10000,
        commissionEarned: Math.round((usageAgg._sum.commissionAmount ?? 0) * 10000) / 10000,
        providerPayouts: Math.round((usageAgg._sum.providerPayout ?? 0) * 10000) / 10000,
        totalTopups: Math.round((topupAgg._sum.amount ?? 0) * 10000) / 10000,
        usageEvents: usageAgg._count,
        commissionRate: Number(settings.commissionRate),
      },
      revenueByDay: revenueByDay.map((r) => ({
        day: r.day,
        gross: Math.round(r.gross * 10000) / 10000,
        commission: Math.round(r.commission * 10000) / 10000,
      })),
      topGpus: topGpuList,
    });
  });
}
