import { NextRequest } from "next/server";
import { db } from "@/lib/db";
import { requireUser } from "@/lib/auth";
import { apiFail, apiOk, handleRoute } from "@/lib/api";
import { logSecurityEvent } from "@/lib/audit";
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
    const userAgent = req.headers.get("user-agent") ?? "";

    const endpoint = await db.serverlessEndpoint.findUnique({ where: { id } });
    if (!endpoint || endpoint.userId !== user.id) {
      return apiFail("Serverless endpoint not found", 404);
    }
    if (endpoint.terminatedAt) {
      return apiFail(
        nrMessage(NR.INVALID_STATE_TRANSITION, "endpoint is already terminated"),
        409,
        { code: NR.INVALID_STATE_TRANSITION }
      );
    }

    const done = await db.$transaction(async (tx) => {
      const upd = await tx.serverlessEndpoint.updateMany({
        where: { id, terminatedAt: null },
        data: { status: "TERMINATED", terminatedAt: new Date() },
      });
      if (upd.count === 0) return false;

      // release the reserved workers back to the offer
      if (endpoint.stockHold > 0) {
        await tx.gpuOffer.update({
          where: { id: endpoint.gpuOfferId },
          data: { stock: { increment: endpoint.stockHold } },
        });
      }

      // running requests may hold borrowed stock — release each one first
      const runningBorrowed = await tx.serverlessRequest.findMany({
        where: { endpointId: id, status: "RUNNING", borrowed: true },
        select: { id: true },
      });
      for (const r of runningBorrowed) {
        await tx.gpuOffer.update({
          where: { id: endpoint.gpuOfferId },
          data: { stock: { increment: 1 } },
        });
      }
      await tx.serverlessRequest.updateMany({
        where: { endpointId: id, status: "RUNNING" },
        data: { status: "CANCELLED" },
      });
      await tx.serverlessRequest.updateMany({
        where: { endpointId: id, status: "QUEUED" },
        data: { status: "CANCELLED" },
      });
      return true;
    });

    if (!done) {
      return apiFail(
        nrMessage(NR.INVALID_STATE_TRANSITION, "endpoint is already terminated"),
        409,
        { code: NR.INVALID_STATE_TRANSITION }
      );
    }

    await logSecurityEvent({
      userId: user.id,
      action: "serverless.terminate",
      severity: "INFO",
      ip,
      userAgent,
      detail: `Terminated ${endpoint.name} — ${endpoint.stockHold} reserved worker(s) released, pending requests cancelled`,
    });

    return apiOk({ terminated: true });
  });
}
