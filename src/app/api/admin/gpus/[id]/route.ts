import { NextRequest } from "next/server";
import { db } from "@/lib/db";
import { requireAdmin } from "@/lib/auth";
import { apiFail, apiOk, handleRoute } from "@/lib/api";
import { adminUpdateGpuSchema } from "@/lib/validators";
import { logSecurityEvent } from "@/lib/audit";
import { clientIp } from "@/lib/rate-limit";

export async function PATCH(
  req: NextRequest,
  ctx: { params: Promise<{ id: string }> }
) {
  return handleRoute(async () => {
    const admin = await requireAdmin();
    const { id } = await ctx.params;
    const ip = clientIp(req.headers);

    const body = await req.json().catch(() => null);
    const parsed = adminUpdateGpuSchema.safeParse(body);
    if (!parsed.success) {
      return apiFail(parsed.error.issues[0]?.message || "Invalid input", 422);
    }

    const offer = await db.gpuOffer.findUnique({ where: { id } });
    if (!offer) return apiFail("GPU offer not found", 404);

    const updated = await db.gpuOffer.update({ where: { id }, data: parsed.data });

    await logSecurityEvent({
      userId: admin.id,
      action: "admin.gpu.update",
      severity: "NOTICE",
      ip,
      userAgent: req.headers.get("user-agent") ?? "",
      detail: `GPU ${offer.name} updated: ${JSON.stringify(parsed.data)}`,
    });

    return apiOk({ offer: updated });
  });
}

export async function DELETE(
  req: NextRequest,
  ctx: { params: Promise<{ id: string }> }
) {
  return handleRoute(async () => {
    const admin = await requireAdmin();
    const { id } = await ctx.params;
    const ip = clientIp(req.headers);

    const offer = await db.gpuOffer.findUnique({
      where: { id },
      include: { _count: { select: { pods: { where: { status: "RUNNING" } } } } },
    });
    if (!offer) return apiFail("GPU offer not found", 404);
    if (offer._count.pods > 0) {
      return apiFail("Cannot retire an offer with running pods", 409);
    }

    await db.gpuOffer.update({ where: { id }, data: { status: "RETIRED" } });

    await logSecurityEvent({
      userId: admin.id,
      action: "admin.gpu.retire",
      severity: "NOTICE",
      ip,
      userAgent: req.headers.get("user-agent") ?? "",
      detail: `GPU offer retired: ${offer.name}`,
    });

    return apiOk({ retired: true });
  });
}
