import { NextRequest } from "next/server";
import { db } from "@/lib/db";
import { requireUser } from "@/lib/auth";
import { apiFail, apiOk, handleRoute } from "@/lib/api";
import { logSecurityEvent } from "@/lib/audit";
import { clientIp } from "@/lib/rate-limit";
import { formatUsd } from "@/contracts/money";
import { NR, nrMessage } from "@/contracts/errors";

export async function POST(
  req: NextRequest,
  ctx: { params: Promise<{ id: string }> }
) {
  return handleRoute(async () => {
    const user = await requireUser();
    const { id } = await ctx.params;
    const ip = clientIp(req.headers);

    const pod = await db.pod.findUnique({
      where: { id },
      include: { gpuOffer: { select: { status: true, name: true } } },
    });
    if (!pod || pod.userId !== user.id || pod.terminatedAt) {
      return apiFail("Pod not found", 404);
    }
    if (pod.status === "RUNNING") {
      return apiFail(nrMessage(NR.INVALID_STATE_TRANSITION, "pod is already running"), 409, {
        code: NR.INVALID_STATE_TRANSITION,
      });
    }
    if (pod.gpuOffer.status !== "ACTIVE") {
      return apiFail(nrMessage(NR.OFFER_UNAVAILABLE, "the GPU offer behind this pod is not active"), 409, {
        code: NR.OFFER_UNAVAILABLE,
      });
    }
    if (user.balance < pod.listedPriceMicros) {
      return apiFail(
        nrMessage(
          NR.INSUFFICIENT_BALANCE,
          `you need at least ${formatUsd(pod.listedPriceMicros)} to start this pod`
        ),
        402,
        { code: NR.INSUFFICIENT_BALANCE }
      );
    }

    const now = new Date();
    const updated = await db.pod.update({
      where: { id },
      data: {
        status: "RUNNING",
        startedAt: now,
        stoppedAt: null,
        lastAccrualAt: now,
      },
    });

    await logSecurityEvent({
      userId: user.id,
      action: "pod.start",
      severity: "INFO",
      ip,
      userAgent: req.headers.get("user-agent") ?? "",
      detail: `Started ${pod.name} (${pod.gpuOffer.name}) — stock hold retained`,
    });

    return apiOk({ status: updated.status });
  });
}
