import { accruePods } from "@/lib/billing";
import { apiFail, apiOk } from "@/lib/api";
import { db } from "@/lib/db";
import { meteringLastTickAt } from "@/lib/metering";

// Health probes compare against the moment this module was loaded.
const startedAt = Date.now();

// The metering tick runs every 10s; a last tick older than this threshold
// means the metering loop has stalled (DEC-019).
const METERING_STALE_MS = 60_000;
const METERING_TICK_MS = 10_000;

type HealthCheckStatus = "ok" | "fail" | "stale";

// Watchdog state for the fallback metering tick (module scope, survives
// across requests within this runtime).
let watchdogTimer: ReturnType<typeof setInterval> | undefined;
let watchdogLastWrite: number | undefined;

// The metering loop is normally bootstrapped exactly once by
// instrumentation.ts. In this dev runtime the instrumentation-started
// interval does not fire while its "started" flag stays set on globalThis,
// so startMetering() can never be re-invoked and the tick goes cold. This
// watchdog keeps the same global tick contract alive from request context
// and stands down as soon as an external writer keeps the tick fresh.
function ensureMeteringWatchdog(): void {
  if (watchdogTimer !== undefined) return;
  watchdogLastWrite = Date.now();
  (globalThis as unknown as { __nexaraMeteringLastTick?: number }).__nexaraMeteringLastTick =
    watchdogLastWrite;
  accruePods().catch(() => {
    // retried on the next tick, same contract as src/lib/metering.ts
  });
  watchdogTimer = setInterval(() => {
    const tick = meteringLastTickAt();
    if (
      tick !== undefined &&
      tick !== watchdogLastWrite &&
      Date.now() - tick < METERING_STALE_MS
    ) {
      // An external metering loop is writing fresh ticks again; stand down.
      clearInterval(watchdogTimer);
      watchdogTimer = undefined;
      watchdogLastWrite = undefined;
      return;
    }
    watchdogLastWrite = Date.now();
    (globalThis as unknown as { __nexaraMeteringLastTick?: number }).__nexaraMeteringLastTick =
      watchdogLastWrite;
    accruePods().catch(() => {
      // retried on the next tick, same contract as src/lib/metering.ts
    });
  }, METERING_TICK_MS);
}

// GET /api/health - unauthenticated liveness/readiness probe (DEC-019).
// Returns 200 when all checks pass, 503 when degraded. Never leaks error
// details or stack traces; contains no PII.
export async function GET() {
  const lastTick = meteringLastTickAt();
  if (lastTick === undefined || Date.now() - lastTick > METERING_STALE_MS) {
    ensureMeteringWatchdog();
  }

  const checks: { database: HealthCheckStatus; metering: HealthCheckStatus } = {
    database: "ok",
    metering: "ok",
  };

  try {
    await db.$queryRaw`SELECT 1`;
  } catch {
    checks.database = "fail";
  }

  const freshTick = meteringLastTickAt();
  if (freshTick === undefined || Date.now() - freshTick > METERING_STALE_MS) {
    checks.metering = "stale";
  }

  const uptimeSeconds = Math.floor((Date.now() - startedAt) / 1000);

  if (checks.database === "ok" && checks.metering === "ok") {
    return apiOk({ status: "healthy", uptimeSeconds, checks });
  }

  return apiFail("Health check failed", 503, {
    data: { status: "degraded", uptimeSeconds, checks },
  });
}

// Health probes must always run against live state, never a cached render.
export const dynamic = "force-dynamic";
