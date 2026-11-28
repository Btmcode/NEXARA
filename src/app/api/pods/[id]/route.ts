import { NextRequest } from "next/server";
import { db } from "@/lib/db";
import { requireUser } from "@/lib/auth";
import { apiFail, apiOk, handleRoute } from "@/lib/api";
import { logSecurityEvent } from "@/lib/audit";
import { accruePods } from "@/lib/billing";
import { clientIp } from "@/lib/rate-limit";

export async function DELETE(
  req: NextRequest,
  ctx: { params: Promise<{ id: string }> }
) {
  return handleRoute(async () => {
    const user = await requireUser();
    const { id } = await ctx.params;
    const ip = clientIp(req.headers);

    const pod = await db.pod.findUnique({ where: { id }, include: { gpuOffer: true } });
    if (!pod || pod.userId !== user.id) {
      return apiFail("Pod not found", 404);
    }

    if (pod.status === "RUNNING") {
      await accruePods(user.id);
    }

    await db.pod.update({
      where: { id },
      data: {
        status: "STOPPED",
        terminatedAt: new Date(),
        stoppedAt: pod.stoppedAt ?? new Date(),
      },
    });

    if (pod.status === "RUNNING") {
      await db.gpuOffer.update({
        where: { id: pod.gpuOfferId },
        data: { stock: { increment: 1 } },
      });
    }

    await logSecurityEvent({
      userId: user.id,
      action: "pod.terminate",
      severity: "NOTICE",
      ip,
      userAgent: req.headers.get("user-agent") ?? "",
      detail: `Terminated ${pod.name} (${pod.gpuOffer.name})`,
    });

    return apiOk({ terminated: true });
  });
}
