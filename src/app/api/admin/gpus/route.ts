import { NextRequest } from "next/server";
import { db } from "@/lib/db";
import { requireAdmin } from "@/lib/auth";
import { apiFail, apiOk, handleRoute } from "@/lib/api";
import {
  adminUpsertGpuSchema,
  adminUpdateGpuSchema,
  gpuStatusParamSchema,
  zodMessage,
} from "@/lib/validators";
import { logSecurityEvent } from "@/lib/audit";
import { clientIp } from "@/lib/rate-limit";
import { tierBps } from "@/lib/settings";
import { toMicros, listedFromBase, formatUsd } from "@/contracts/money";
import { NR } from "@/contracts/errors";

export async function GET(req: NextRequest) {
  return handleRoute(async () => {
    await requireAdmin();
    const { searchParams } = new URL(req.url);

    const statusRaw = searchParams.get("status");
    const statusParsed = gpuStatusParamSchema.safeParse(statusRaw);
    if (statusRaw && !statusParsed.success) {
      return apiFail("Invalid query parameter: status", 422, {
        code: NR.INVALID_QUERY_PARAM,
      });
    }

    const offers = await db.gpuOffer.findMany({
      where: statusParsed.success ? { status: statusParsed.data } : {},
      orderBy: [{ cloudType: "asc" }, { listedPriceMicros: "desc" }],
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
      return apiFail(zodMessage(parsed.error), 422);
    }
    const { pricePerHour, cloudType, ...rest } = parsed.data;

    const bps = await tierBps(cloudType);
    const basePriceMicros = toMicros(pricePerHour);
    const listedPriceMicros = listedFromBase(basePriceMicros, bps);

    const offer = await db.gpuOffer.create({
      data: {
        ...rest,
        cloudType,
        basePriceMicros,
        listedPriceMicros,
        status: parsed.data.status ?? "ACTIVE",
        stock: parsed.data.stock ?? 1,
        bandwidthGbps: parsed.data.bandwidthGbps ?? 2.5,
      },
    });

    await logSecurityEvent({
      userId: admin.id,
      action: "admin.gpu.create",
      severity: "INFO",
      ip,
      userAgent: req.headers.get("user-agent") ?? "",
      detail: `GPU offer created: ${offer.name} @ ${formatUsd(listedPriceMicros)}/hr listed (${cloudType}, ${bps} bps)`,
    });

    return apiOk({ offer }, 201);
  });
}
