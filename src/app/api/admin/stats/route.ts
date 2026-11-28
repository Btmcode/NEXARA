import { db } from "@/lib/db";
import { requireAdmin } from "@/lib/auth";
import { apiOk, handleRoute } from "@/lib/api";
import { accruePods } from "@/lib/billing";
import { getCommissionTiers } from "@/lib/settings";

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
      tiers,
    ] = await Promise.all([
      db.user.count(),
      db.user.count({ where: { lastLoginAt: { gte: new Date(Date.now() - 30 * 24 * 3600 * 1000) } } }),
      db.pod.count({ where: { status: "RUNNING", terminatedAt: null } }),
      db.pod.count(),
      db.gpuOffer.count({ where: { status: "ACTIVE" } }),
      db.gpuOffer.aggregate({ _sum: { stock: true } }),
      // billed usage only: FAILED windows carry zero commission/payout and
      // must never inflate platform economics
      db.usageRecord.aggregate({
        where: { billed: true },
        _sum: { grossMicros: true, commissionMicros: true, payoutMicros: true },
        _count: true,
      }),
      db.transaction.aggregate({
        where: { type: "DEPOSIT", status: "SUCCEEDED" },
        _sum: { amountMicros: true },
      }),
      db.usageRecord.groupBy({
        by: ["podId"],
        where: { billed: true },
        _sum: { grossMicros: true, commissionMicros: true },
        _count: true,
      }),
      getCommissionTiers(),
    ]);

    const usageRows = await db.usageRecord.findMany({
      where: {
        billed: true,
        billedAt: { gte: new Date(Date.now() - 14 * 24 * 3600 * 1000) },
      },
      select: { billedAt: true, grossMicros: true, commissionMicros: true },
    });
    const dayMap = new Map<string, { gross: bigint; commission: bigint }>();
    for (const row of usageRows) {
      const day = row.billedAt.toISOString().slice(0, 10);
      const agg = dayMap.get(day) || { gross: 0n, commission: 0n };
      agg.gross += row.grossMicros;
      agg.commission += row.commissionMicros;
      dayMap.set(day, agg);
    }
    const revenueByDay = [...dayMap.entries()]
      .sort(([a], [b]) => (a < b ? -1 : 1))
      .map(([day, agg]) => ({ day, gross: agg.gross, commission: agg.commission }));

    const podIds = topGpus.map((t) => t.podId);
    const pods = await db.pod.findMany({
      where: { id: { in: podIds } },
      include: { gpuOffer: true },
    });
    const podMap = new Map(pods.map((p) => [p.id, p]));

    const gpuRevenue = new Map<
      string,
      { name: string; gross: bigint; commission: bigint; jobs: number }
    >();
    for (const t of topGpus) {
      const pod = podMap.get(t.podId);
      const key = pod?.gpuOffer.name || "Unknown";
      const prev = gpuRevenue.get(key) || { name: key, gross: 0n, commission: 0n, jobs: 0 };
      prev.gross += t._sum.grossMicros ?? 0n;
      prev.commission += t._sum.commissionMicros ?? 0n;
      prev.jobs += t._count;
      gpuRevenue.set(key, prev);
    }
    const topGpuList = [...gpuRevenue.values()]
      .sort((a, b) => (b.gross > a.gross ? 1 : b.gross < a.gross ? -1 : 0))
      .slice(0, 8);

    return apiOk({
      users: { total: userCount, active30d: activeUsers },
      pods: { running: runningPods, total: totalPods },
      inventory: { offers: gpuOfferCount, totalGpus: totalStock._sum.stock ?? 0 },
      revenue: {
        grossVolume: usageAgg._sum.grossMicros ?? 0n,
        commissionEarned: usageAgg._sum.commissionMicros ?? 0n,
        providerPayouts: usageAgg._sum.payoutMicros ?? 0n,
        totalTopups: topupAgg._sum.amountMicros ?? 0n,
        usageEvents: usageAgg._count,
        commissionRate: tiers.secure / 10_000,
      },
      revenueByDay,
      topGpus: topGpuList,
    });
  });
}
