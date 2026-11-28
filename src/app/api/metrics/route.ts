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

    const minPrice = offers.length
      ? Math.min(...offers.map((o) => o.pricePerHour))
      : 0;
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
