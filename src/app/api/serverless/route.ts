import { NextRequest } from "next/server";
import { db } from "@/lib/db";
import { requireUser } from "@/lib/auth";
import { apiFail, apiOk, handleRoute } from "@/lib/api";
import { createEndpointSchema, zodMessage } from "@/lib/validators";
import { rateLimit, clientIp } from "@/lib/rate-limit";
import { logSecurityEvent } from "@/lib/audit";
import { accrueServerless } from "@/lib/serverless-billing";
import { formatUsd } from "@/contracts/money";
import { NR, nrMessage } from "@/contracts/errors";

export async function GET() {
  return handleRoute(async () => {
    const user = await requireUser();
    await accrueServerless(user.id);

    const endpoints = await db.serverlessEndpoint.findMany({
      where: {
        userId: user.id,
        status: { not: "TERMINATED" },
      },
      include: { gpuOffer: true },
      orderBy: { createdAt: "desc" },
    });

    const ids = endpoints.map((e) => e.id);
    const counts = new Map<string, number>();
    if (ids.length) {
      const grouped = await db.serverlessRequest.groupBy({
        by: ["endpointId", "status"],
        where: { endpointId: { in: ids }, status: { in: ["QUEUED", "RUNNING"] } },
        _count: { _all: true },
      });
      for (const row of grouped) {
        counts.set(`${row.endpointId}:${row.status}`, row._count._all);
      }
    }

    const enriched = endpoints.map((e) => ({
      id: e.id,
      name: e.name,
      image: e.image,
      status: e.status,
      workersMin: e.workersMin,
      workersMax: e.workersMax,
      idleTimeout: e.idleTimeout,
      listedPriceMicros: e.listedPriceMicros,
      stockHold: e.stockHold,
      accruedCostMicros: e.accruedCostMicros,
      idleCostMicros: e.idleCostMicros,
      activeCostMicros: e.activeCostMicros,
      totalRequests: e.totalRequests,
      pendingCount: counts.get(`${e.id}:QUEUED`) ?? 0,
      runningCount: counts.get(`${e.id}:RUNNING`) ?? 0,
      lastActivityAt: e.lastActivityAt,
      createdAt: e.createdAt,
      gpu: {
        id: e.gpuOffer.id,
        name: e.gpuOffer.name,
        model: e.gpuOffer.model,
        vram: e.gpuOffer.vram,
        ram: e.gpuOffer.ram,
        vcpus: e.gpuOffer.vcpus,
        region: e.gpuOffer.region,
        datacenter: e.gpuOffer.datacenter,
        cloudType: e.gpuOffer.cloudType,
      },
    }));

    return apiOk({ endpoints: enriched });
  });
}

export async function POST(req: NextRequest) {
  return handleRoute(async () => {
    const user = await requireUser();
    const ip = clientIp(req.headers);
    const userAgent = req.headers.get("user-agent") ?? "";

    const rl = rateLimit(`serverless_create:${user.id}`, 6, 60_000);
    if (!rl.ok) {
      await logSecurityEvent({
        userId: user.id,
        action: "serverless.create.rate_limited",
        severity: "WARN",
        ip,
        userAgent,
      });
      return apiFail("Deployment rate limit reached. Slow down.", 429);
    }

    const body = await req.json().catch(() => null);
    const parsed = createEndpointSchema.safeParse(body);
    if (!parsed.success) {
      return apiFail(zodMessage(parsed.error), 422);
    }
    const { gpuOfferId, name, image, workersMin, workersMax, idleTimeout } = parsed.data;

    const offer = await db.gpuOffer.findUnique({ where: { id: gpuOfferId } });
    if (!offer) {
      return apiFail(nrMessage(NR.ENDPOINT_UNAVAILABLE), 404, {
        code: NR.ENDPOINT_UNAVAILABLE,
      });
    }
    if (offer.status !== "ACTIVE") {
      return apiFail(nrMessage(NR.ENDPOINT_UNAVAILABLE), 409, {
        code: NR.ENDPOINT_UNAVAILABLE,
      });
    }

    if (user.balance < offer.listedPriceMicros) {
      return apiFail(
        nrMessage(
          NR.INSUFFICIENT_BALANCE,
          `you need at least ${formatUsd(offer.listedPriceMicros)} to deploy this GPU`
        ),
        402,
        { code: NR.INSUFFICIENT_BALANCE }
      );
    }

    const existing = await db.serverlessEndpoint.findFirst({
      where: { userId: user.id, name, terminatedAt: null },
    });
    if (existing) {
      return apiFail(nrMessage(NR.ENDPOINT_NAME_TAKEN), 409, {
        code: NR.ENDPOINT_NAME_TAKEN,
      });
    }

    const endpoint = await db.$transaction(async (tx) => {
      if (workersMin > 0) {
        const hold = await tx.gpuOffer.updateMany({
          where: { id: offer.id, stock: { gte: workersMin }, status: "ACTIVE" },
          data: { stock: { decrement: workersMin } },
        });
        if (hold.count === 0) return null;
      }
      return tx.serverlessEndpoint.create({
        data: {
          userId: user.id,
          gpuOfferId: offer.id,
          name,
          ...(image ? { image } : {}),
          workersMin,
          workersMax,
          idleTimeout,
          listedPriceMicros: offer.listedPriceMicros,
          stockHold: workersMin,
        },
      });
    });

    if (!endpoint) {
      return apiFail(nrMessage(NR.STOCK_UNAVAILABLE), 409, { code: NR.STOCK_UNAVAILABLE });
    }

    await logSecurityEvent({
      userId: user.id,
      action: "serverless.create",
      severity: "INFO",
      ip,
      userAgent,
      detail: `${offer.name} @ ${offer.region} (${formatUsd(offer.listedPriceMicros)}/hr) — endpoint ${endpoint.id}`,
    });

    return apiOk({ endpoint: { id: endpoint.id, name: endpoint.name } }, 201);
  });
}
