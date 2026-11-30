import { NextRequest } from "next/server";
import { db } from "@/lib/db";
import { requireUser } from "@/lib/auth";
import { apiFail, apiOk, handleRoute } from "@/lib/api";
import { submitRequestSchema, zodMessage } from "@/lib/validators";
import { rateLimit, clientIp } from "@/lib/rate-limit";
import { logSecurityEvent } from "@/lib/audit";
import { NR, nrMessage } from "@/contracts/errors";

export async function POST(
  req: NextRequest,
  ctx: { params: Promise<{ id: string }> }
) {
  return handleRoute(async () => {
    const user = await requireUser();
    const { id } = await ctx.params;
    const ip = clientIp(req.headers);
    const userAgent = req.headers.get("user-agent") ?? "";

    const rl = rateLimit(`serverless_submit:${user.id}:${id}`, 30, 60_000);
    if (!rl.ok) {
      await logSecurityEvent({
        userId: user.id,
        action: "serverless.request.rate_limited",
        severity: "WARN",
        ip,
        userAgent,
      });
      return apiFail("Too many serverless requests. Try again later.", 429);
    }

    const endpoint = await db.serverlessEndpoint.findUnique({ where: { id } });
    if (!endpoint || endpoint.userId !== user.id) {
      return apiFail("Serverless endpoint not found", 404);
    }
    if (endpoint.status !== "ACTIVE") {
      return apiFail(
        nrMessage(NR.INVALID_STATE_TRANSITION, "endpoint is not active"),
        409,
        { code: NR.INVALID_STATE_TRANSITION }
      );
    }

    const pending = await db.serverlessRequest.count({
      where: { endpointId: id, status: { in: ["QUEUED", "RUNNING"] } },
    });
    if (pending >= endpoint.workersMax * 2) {
      return apiFail(nrMessage(NR.TOO_MANY_PENDING), 429, {
        code: NR.TOO_MANY_PENDING,
      });
    }

    const body = await req.json().catch(() => null);
    const parsed = submitRequestSchema.safeParse(body);
    if (!parsed.success) {
      return apiFail(zodMessage(parsed.error), 422);
    }

    const request = await db.serverlessRequest.create({
      data: {
        endpointId: endpoint.id,
        userId: user.id,
        input: parsed.data.input ?? "{}",
      },
    });

    await logSecurityEvent({
      userId: user.id,
      action: "serverless.request_submit",
      severity: "INFO",
      ip,
      userAgent,
      detail: `Queued request ${request.id} on ${endpoint.name} (${pending + 1}/${endpoint.workersMax * 2} pending)`,
    });

    return apiOk({ requestId: request.id }, 201);
  });
}

export async function GET(
  req: NextRequest,
  ctx: { params: Promise<{ id: string }> }
) {
  return handleRoute(async () => {
    const user = await requireUser();
    const { id } = await ctx.params;

    const endpoint = await db.serverlessEndpoint.findUnique({ where: { id } });
    if (!endpoint || endpoint.userId !== user.id) {
      return apiFail("Serverless endpoint not found", 404);
    }

    const requests = await db.serverlessRequest.findMany({
      where: { endpointId: id },
      orderBy: { queuedAt: "desc" },
      take: 20,
    });

    return apiOk({
      requests: requests.map((r) => ({
        id: r.id,
        status: r.status,
        executionMs: r.executionMs,
        coldStartMs: r.coldStartMs,
        grossMicros: r.grossMicros,
        billed: r.billed,
        errorMessage: r.errorMessage,
        queuedAt: r.queuedAt,
        startedAt: r.startedAt,
        completedAt: r.completedAt,
      })),
    });
  });
}
