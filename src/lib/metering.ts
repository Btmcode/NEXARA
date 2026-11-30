import { accruePods } from "@/lib/billing";
import { accrueServerless } from "@/lib/serverless-billing";

const TICK_MS = 10_000;

const globalForMetering = globalThis as unknown as {
  __nexaraMeteringStarted?: boolean;
  __nexaraMeteringLastTick?: number;
};

/** Timestamp (epoch ms) of the most recent completed tick, for health probes. */
export function meteringLastTickAt(): number | undefined {
  return globalForMetering.__nexaraMeteringLastTick;
}

export function startMetering(): void {
  if (globalForMetering.__nexaraMeteringStarted) return;
  globalForMetering.__nexaraMeteringStarted = true;
  console.log(`[metering] background accrual tick started (${TICK_MS / 1000}s interval)`);
  const timer = setInterval(() => {
    globalForMetering.__nexaraMeteringLastTick = Date.now();
    accruePods().catch(() => {
      // retried on the next tick
    });
    accrueServerless().catch(() => {
      // retried on the next tick
    });
  }, TICK_MS);
  if (typeof timer.unref === "function") timer.unref();
}
