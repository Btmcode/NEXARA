import { accruePods } from "@/lib/billing";

const TICK_MS = 10_000;

const globalForMetering = globalThis as unknown as {
  __nexaraMeteringStarted?: boolean;
};

export function startMetering(): void {
  if (globalForMetering.__nexaraMeteringStarted) return;
  globalForMetering.__nexaraMeteringStarted = true;
  console.log(`[metering] background accrual tick started (${TICK_MS / 1000}s interval)`);
  const timer = setInterval(() => {
    accruePods().catch(() => {
      // retried on the next tick
    });
  }, TICK_MS);
  if (typeof timer.unref === "function") timer.unref();
}
