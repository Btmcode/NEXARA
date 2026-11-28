export const MICROS_PER_USD = 1_000_000n;
export const BPS_DENOMINATOR = 10_000n;

export type Micros = bigint;

export function toMicros(usd: number): Micros {
  return BigInt(Math.round(usd * Number(MICROS_PER_USD)));
}

export function microsToNumber(micros: Micros | string): number {
  const m = typeof micros === "string" ? BigInt(micros || "0") : micros;
  return Number(m) / Number(MICROS_PER_USD);
}

function fixedFromMicros(micros: Micros, decimals: number): string {
  const negative = micros < 0n;
  const abs = negative ? -micros : micros;
  const scale = 10n ** BigInt(decimals);
  const units = abs / MICROS_PER_USD;
  const frac = ((abs % MICROS_PER_USD) * scale) / MICROS_PER_USD;
  const fracStr = frac.toString().padStart(decimals, "0");
  const body = `${units.toString()}.${fracStr}`;
  return negative ? `-${body}` : body;
}

export function formatUsd(micros: Micros | string, decimals = 2): string {
  const m = typeof micros === "string" ? BigInt(micros || "0") : micros;
  return `$${fixedFromMicros(m, decimals)}`;
}

export function formatUsdPerHour(micros: Micros | string): string {
  const m = typeof micros === "string" ? BigInt(micros || "0") : micros;
  const abs = m < 0n ? -m : m;
  return formatUsd(m, abs < 100_000n ? 3 : 2);
}

export function signedFormatUsd(micros: Micros | string, decimals = 2): string {
  const m = typeof micros === "string" ? BigInt(micros || "0") : micros;
  if (m > 0n) return `+${formatUsd(m, decimals)}`;
  return formatUsd(m, decimals);
}

export function microsSign(micros: Micros | string): 1 | 0 | -1 {
  const m = typeof micros === "string" ? BigInt(micros || "0") : micros;
  if (m > 0n) return 1;
  if (m < 0n) return -1;
  return 0;
}

export interface PayoutSplit {
  payout: Micros;
  commission: Micros;
}

/**
 * Exact zero-drift split. The provider receives gross / (1 + rate), floored;
 * the single-micro remainder belongs to the platform so that
 * commission + payout == gross holds without rounding loss.
 */
export function payoutFor(gross: Micros, rateBps: number): PayoutSplit {
  if (gross <= 0n) return { payout: 0n, commission: 0n };
  const payout = (gross * BPS_DENOMINATOR) / (BPS_DENOMINATOR + BigInt(rateBps));
  return { payout, commission: gross - payout };
}

/**
 * Listed price from a provider base price: base x (1 + rate), ceiling division
 * so that payoutFor(listed, rate) never undercuts the base price.
 */
export function listedFromBase(base: Micros, rateBps: number): Micros {
  if (base <= 0n) return 0n;
  const numerator = base * (BPS_DENOMINATOR + BigInt(rateBps));
  return (numerator + BPS_DENOMINATOR - 1n) / BPS_DENOMINATOR;
}

/** Gross micros for an elapsed second count at a per-hour micros price. */
export function grossForSeconds(priceMicrosPerHour: Micros, seconds: number): Micros {
  if (seconds <= 0) return 0n;
  return (priceMicrosPerHour * BigInt(seconds)) / 3_600n;
}
