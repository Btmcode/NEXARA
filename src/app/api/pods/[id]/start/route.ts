import { NextRequest } from "next/server";
import { db } from "@/lib/db";
import { requireUser } from "@/lib/auth";
import { apiFail, apiOk, handleRoute } from "@/lib/api";

export async function POST(
  req: NextRequest,
  ctx: { params: Promise<{ id: string }> }
) {
  return handleRoute(async () => {
    const user = await requireUser();
    const { id } = await ctx.params;

    const pod = await db.pod.findUnique({ where: { id } });
    if (!pod || pod.userId !== user.id || pod.terminatedAt) {
      return apiFail("Pod not found", 404);
    }
    if (pod.status === "RUNNING") {
      return apiFail("Pod is already running", 409);
    }

    if (user.balance <= 0) {
      return apiFail("Insufficient balance to start the pod", 402);
    }

    const updated = await db.pod.update({
      where: { id },
      data: { status: "RUNNING", stoppedAt: null, lastAccruedAt: new Date() },
    });

    return apiOk({ status: updated.status });
  });
}
