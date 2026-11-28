import { NextRequest } from "next/server";
import { db } from "@/lib/db";
import { requireUser } from "@/lib/auth";
import { apiFail, apiOk, handleRoute } from "@/lib/api";
import { deployPodSchema } from "@/lib/validators";
import { rateLimit, clientIp } from "@/lib/rate-limit";
import { logSecurityEvent } from "@/lib/audit";
import { accruePods } from "@/lib/billing";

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
      const liveSeconds =
        p.status === "RUNNING"
          ? Math.floor((Date.now() - p.lastAccruedAt.getTime()) / 1000)
          : 0;
      const liveCost =
        p.status === "RUNNING"
          ? Math.round(((p.pricePerHour * liveSeconds) / 3600) * 10000) / 10000
          : 0;
      return {
        id: p.id,
        name: p.name,
        image: p.image,
        status: p.status,
        ports: p.ports,
        endpoint: p.endpoint,
        pricePerHour: p.pricePerHour,
        containerDiskGb: p.containerDiskGb,
        volumeDiskGb: p.volumeDiskGb,
        accruedCost: Math.round((p.accruedCost + liveCost) * 10000) / 10000,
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
        severity: "WARNING",
        ip,
        userAgent: req.headers.get("user-agent") ?? "",
      });
      return apiFail("Deployment rate limit reached. Slow down.", 429);
    }

    const body = await req.json().catch(() => null);
    const parsed = deployPodSchema.safeParse(body);
    if (!parsed.success) {
      return apiFail(parsed.error.issues[0]?.message || "Invalid input", 422);
    }
    const { gpuOfferId, name, image, containerDiskGb, volumeDiskGb } = parsed.data;

    const offer = await db.gpuOffer.findUnique({ where: { id: gpuOfferId } });
    if (!offer || offer.status !== "ACTIVE") {
      return apiFail("This GPU offer is no longer available", 404);
    }
    if (offer.stock < 1) {
      return apiFail("No capacity left for this GPU right now", 409);
    }

    const extraDisk = (containerDiskGb ?? 20) - 20 + (volumeDiskGb ?? 0);
    const estCost = offer.pricePerHour * 1;

    if (user.balance < estCost) {
      return apiFail(
        `Insufficient balance. You need at least $${estCost.toFixed(2)} to deploy this GPU.`,
        402
      );
    }

    const existing = await db.pod.findFirst({
      where: { userId: user.id, name, terminatedAt: null },
    });
    if (existing) {
      return apiFail("You already have a pod with this name", 409);
    }

    const pod = await db.pod.create({
      data: {
        userId: user.id,
        gpuOfferId: offer.id,
        name,
        status: "RUNNING",
        pricePerHour: offer.pricePerHour,
        image: image || "nexara/base:cuda12.4",
        containerDiskGb: containerDiskGb ?? 20,
        volumeDiskGb: volumeDiskGb ?? 0,
        endpoint: podEndpoint(name),
        ports: "8888,22",
      },
      include: { gpuOffer: true },
    });

    await db.gpuOffer.update({
      where: { id: offer.id },
      data: { stock: { decrement: 1 } },
    });

    await logSecurityEvent({
      userId: user.id,
      action: "pod.deploy",
      severity: "INFO",
      ip,
      userAgent: req.headers.get("user-agent") ?? "",
      detail: `${offer.name} @ ${offer.region} ($${offer.pricePerHour}/hr) — pod ${pod.id}`,
    });

    return apiOk({ pod: { id: pod.id, name: pod.name } }, 201);
  });
}
