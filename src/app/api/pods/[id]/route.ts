import { NextRequest } from "next/server";
import { db } from "@/lib/db";
import { requireUser } from "@/lib/auth";
import { apiFail, apiOk, handleRoute } from "@/lib/api";
import { logSecurityEvent } from "@/lib/audit";
import { accruePods } from "@/lib/billing";
import { clientIp } from "@/lib/rate-limit";
import { NR, nrMessage } from "@/contracts/errors";

export async function DELETE(
  req: NextRequest,
  ctx: { params: Promise<{ id: string }> }
) {
  return handleRoute(async () => {
    const user = await requireUser();
    const { id } = await ctx.params;
    const ip = clientIp(req.headers);

    const pod = await db.pod.findUnique({ where: { id } });
    if (!pod || pod.userId !== user.id) {
      return apiFail("Pod not found", 404);
    }
    if (pod.terminatedAt) {
      return apiFail(nrMessage(NR.INVALID_STATE_TRANSITION, "pod is already terminated"), 409, {
        code: NR.INVALID_STATE_TRANSITION,
      });
    }

    if (pod.status === "RUNNING") {
      await accruePods(user.id);
    }

    const done = await db.$transaction(async (tx) => {
      const upd = await tx.pod.updateMany({
        where: { id, terminatedAt: null },
        data: {
          status: "TERMINATED",
          terminatedAt: new Date(),
          stoppedAt: pod.stoppedAt ?? new Date(),
        },
      });
      if (upd.count === 0) return false;
      await tx.gpuOffer.update({
        where: { id: pod.gpuOfferId },
        data: { stock: { increment: 1 } },
      });
      return true;
    });

    if (!done) {
      return apiFail(nrMessage(NR.INVALID_STATE_TRANSITION, "pod is already terminated"), 409, {
        code: NR.INVALID_STATE_TRANSITION,
      });
    }

    await logSecurityEvent({
      userId: user.id,
      action: "pod.terminate",
      severity: "INFO",
      ip,
      userAgent: req.headers.get("user-agent") ?? "",
      detail: `Terminated ${pod.name} — stock hold released`,
    });

    return apiOk({ terminated: true });
  });
}
