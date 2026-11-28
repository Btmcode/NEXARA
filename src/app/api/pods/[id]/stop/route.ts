import { NextRequest } from "next/server";
import { db } from "@/lib/db";
import { requireUser } from "@/lib/auth";
import { apiFail, apiOk, handleRoute } from "@/lib/api";
import { logSecurityEvent } from "@/lib/audit";
import { accruePods } from "@/lib/billing";
import { clientIp } from "@/lib/rate-limit";
import { NR, nrMessage } from "@/contracts/errors";

export async function POST(
  req: NextRequest,
  ctx: { params: Promise<{ id: string }> }
) {
  return handleRoute(async () => {
    const user = await requireUser();
    const { id } = await ctx.params;
    const ip = clientIp(req.headers);

    const pod = await db.pod.findUnique({ where: { id } });
    if (!pod || pod.userId !== user.id || pod.terminatedAt) {
      return apiFail("Pod not found", 404);
    }
    if (pod.status !== "RUNNING") {
      return apiFail(nrMessage(NR.INVALID_STATE_TRANSITION, "pod is not running"), 409, {
        code: NR.INVALID_STATE_TRANSITION,
      });
    }

    // final metering pass bills the running window; it may auto-stop the pod
    await accruePods(user.id);

    await db.pod.updateMany({
      where: { id, status: "RUNNING" },
      data: { status: "STOPPED", stoppedAt: new Date() },
    });

    await logSecurityEvent({
      userId: user.id,
      action: "pod.stop",
      severity: "INFO",
      ip,
      userAgent: req.headers.get("user-agent") ?? "",
      detail: `Stopped ${pod.name} — metering paused, stock hold retained`,
    });

    return apiOk({ status: "STOPPED" });
  });
}
