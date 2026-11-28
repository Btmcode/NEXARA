import { NextRequest } from "next/server";
import { db } from "@/lib/db";
import { requireUser } from "@/lib/auth";
import { apiFail, apiOk, handleRoute } from "@/lib/api";
import { deployPodSchema, zodMessage } from "@/lib/validators";
import { rateLimit, clientIp } from "@/lib/rate-limit";
import { logSecurityEvent } from "@/lib/audit";
import { accruePods, pendingMicros } from "@/lib/billing";
import { formatUsd } from "@/contracts/money";
import { NR, nrMessage } from "@/contracts/errors";

function podEndpoint(name: string): string {
  const slug = name.toLowerCase().replace(/[^a-z0-9]+/g, "-").slice(0, 24);
  return `https://${slug}-${Math.random().toString(36).slice(2, 8)}.pods.nexara.io:8888`;
}

export async function GET(req: NextRequest) {
  return handleRoute(async () => {
    const user = await requireUser();
    await accruePods(user.id);

    const pods = await db.pod.findMany({
      where: {
        userId: user.id,
        terminatedAt: null,
      },
      include: { gpuOffer: true },
      orderBy: { createdAt: "desc" },
    });

    const enriched = pods.map((p) => {
      const live =
        p.status === "RUNNING"
          ? pendingMicros({
              listedPriceMicros: p.listedPriceMicros,
              accruedCostMicros: p.accruedCostMicros,
              accruedSeconds: p.accruedSeconds,
              lastAccrualAt: p.lastAccrualAt,
            })
          : 0n;
      return {
        id: p.id,
        name: p.name,
        image: p.image,
        status: p.status,
        ports: p.ports,
        endpoint: p.endpoint,
        stockHold: p.stockHold,
        listedPriceMicros: p.listedPriceMicros,
        containerDiskGb: p.containerDiskGb,
        volumeDiskGb: p.volumeDiskGb,
        accruedCostMicros: p.accruedCostMicros + live,
        gpu: {
          id: p.gpuOffer.id,
          name: p.gpuOffer.name,
          model: p.gpuOffer.model,
          vram: p.gpuOffer.vram,
          ram: p.gpuOffer.ram,
          vcpus: p.gpuOffer.vcpus,
          region: p.gpuOffer.region,
          datacenter: p.gpuOffer.datacenter,
          cloudType: p.gpuOffer.cloudType,
        },
        startedAt: p.startedAt,
        stoppedAt: p.stoppedAt,
        createdAt: p.createdAt,
      };
    });

    return apiOk({ pods: enriched });
  });
}

export async function POST(req: NextRequest) {
  return handleRoute(async () => {
    const user = await requireUser();
    const ip = clientIp(req.headers);

    const rl = rateLimit(`deploy:${user.id}`, 12, 60 * 1000);
    if (!rl.ok) {
      await logSecurityEvent({
        userId: user.id,
        action: "pod.deploy.rate_limited",
        severity: "WARN",
        ip,
        userAgent: req.headers.get("user-agent") ?? "",
      });
      return apiFail("Deployment rate limit reached. Slow down.", 429);
    }

    const body = await req.json().catch(() => null);
    const parsed = deployPodSchema.safeParse(body);
    if (!parsed.success) {
      return apiFail(zodMessage(parsed.error), 422);
    }
    const { gpuOfferId, name, image, containerDiskGb, volumeDiskGb } = parsed.data;

    const offer = await db.gpuOffer.findUnique({ where: { id: gpuOfferId } });
    if (!offer) {
      return apiFail(nrMessage(NR.OFFER_UNAVAILABLE, "unknown offer id"), 404, {
        code: NR.OFFER_UNAVAILABLE,
      });
    }
    if (offer.status !== "ACTIVE") {
      return apiFail(nrMessage(NR.OFFER_UNAVAILABLE, "offer is not active"), 409, {
        code: NR.OFFER_UNAVAILABLE,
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

    const existing = await db.pod.findFirst({
      where: { userId: user.id, name, terminatedAt: null },
    });
    if (existing) {
      return apiFail("You already have a pod with this name", 409);
    }

    const pod = await db.$transaction(async (tx) => {
      const hold = await tx.gpuOffer.updateMany({
        where: { id: offer.id, stock: { gte: 1 }, status: "ACTIVE" },
        data: { stock: { decrement: 1 } },
      });
      if (hold.count === 0) return null;
      return tx.pod.create({
        data: {
          userId: user.id,
          gpuOfferId: offer.id,
          name,
          status: "RUNNING",
          stockHold: true,
          listedPriceMicros: offer.listedPriceMicros,
          image: image || "nexara/base:cuda12.4",
          containerDiskGb: containerDiskGb ?? 20,
          volumeDiskGb: volumeDiskGb ?? 0,
          endpoint: podEndpoint(name),
          ports: "8888,22",
        },
      });
    });

    if (!pod) {
      return apiFail(nrMessage(NR.STOCK_UNAVAILABLE), 409, { code: NR.STOCK_UNAVAILABLE });
    }

    await logSecurityEvent({
      userId: user.id,
      action: "pod.deploy",
      severity: "INFO",
      ip,
      userAgent: req.headers.get("user-agent") ?? "",
      detail: `${offer.name} @ ${offer.region} (${formatUsd(offer.listedPriceMicros)}/hr) — pod ${pod.id}`,
    });

    return apiOk({ pod: { id: pod.id, name: pod.name } }, 201);
  });
}
