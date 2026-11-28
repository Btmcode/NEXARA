import { NextRequest } from "next/server";
import { db } from "@/lib/db";
import { requireAdmin } from "@/lib/auth";
import { apiFail, apiOk, handleRoute } from "@/lib/api";
import { adminUpsertGpuSchema } from "@/lib/validators";
import { logSecurityEvent } from "@/lib/audit";
import { clientIp } from "@/lib/rate-limit";

export async function GET(req: NextRequest) {
  return handleRoute(async () => {
    await requireAdmin();
    const { searchParams } = new URL(req.url);
    const status = searchParams.get("status");

    const offers = await db.gpuOffer.findMany({
      where: status ? { status } : {},
      orderBy: [{ cloudType: "asc" }, { pricePerHour: "desc" }],
    });
    return apiOk({ offers });
  });
}

export async function POST(req: NextRequest) {
  return handleRoute(async () => {
    const admin = await requireAdmin();
    const ip = clientIp(req.headers);

    const body = await req.json().catch(() => null);
    const parsed = adminUpsertGpuSchema.safeParse(body);
    if (!parsed.success) {
      return apiFail(parsed.error.issues[0]?.message || "Invalid input", 422);
    }

    const offer = await db.gpuOffer.create({ data: parsed.data });

    await logSecurityEvent({
      userId: admin.id,
      action: "admin.gpu.create",
      severity: "NOTICE",
      ip,
      userAgent: req.headers.get("user-agent") ?? "",
      detail: `GPU offer created: ${parsed.data.name} @ $${parsed.data.pricePerHour}/hr (${parsed.data.cloudType})`,
    });

    return apiOk({ offer }, 201);
  });
}
