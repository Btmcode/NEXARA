import { db } from "@/lib/db";
import { apiOk, handleRoute } from "@/lib/api";
import { accruePods } from "@/lib/billing";

export async function GET() {
  return handleRoute(async () => {
    await accruePods();

    const [offers, totalUsers, runningPods] = await Promise.all([
      db.gpuOffer.findMany({ where: { status: "ACTIVE" } }),
      db.user.count(),
      db.pod.count({ where: { status: "RUNNING" } }),
    ]);

    let minPrice = 0n;
    for (const o of offers) {
      if (minPrice === 0n || o.listedPriceMicros < minPrice) {
        minPrice = o.listedPriceMicros;
      }
    }
    const totalGpus = offers.reduce((acc, o) => acc + o.stock, 0);
    const regions = new Set(offers.map((o) => o.region)).size;

    return apiOk({
      gpuModels: new Set(offers.map((o) => o.model)).size,
      totalGpus,
      regions,
      totalUsers,
      runningPods,
      startingPrice: minPrice,
    });
  });
}
