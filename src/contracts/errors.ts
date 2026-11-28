export const NR = {
  INSUFFICIENT_BALANCE: "NR-1001",
  BELOW_MINIMUM_TOPUP: "NR-1002",
  OFFER_UNAVAILABLE: "NR-1003",
  INVALID_STATE_TRANSITION: "NR-1004",
  IDEMPOTENCY_CONFLICT: "NR-1005",
  INVALID_QUERY_PARAM: "NR-1006",
  STOCK_UNAVAILABLE: "NR-1007",
  PAYMENTS_DISABLED: "NR-1008",
} as const;

export type NrCode = (typeof NR)[keyof typeof NR];

const MESSAGES: Record<NrCode, string> = {
  [NR.INSUFFICIENT_BALANCE]: "Insufficient balance",
  [NR.BELOW_MINIMUM_TOPUP]: "Top-up amount is below the minimum",
  [NR.OFFER_UNAVAILABLE]: "This GPU offer is no longer available",
  [NR.INVALID_STATE_TRANSITION]: "Invalid state transition for this resource",
  [NR.IDEMPOTENCY_CONFLICT]: "Idempotency conflict: this key was already used with a different payload",
  [NR.INVALID_QUERY_PARAM]: "Invalid query parameter",
  [NR.STOCK_UNAVAILABLE]: "No capacity left for this GPU right now",
  [NR.PAYMENTS_DISABLED]: "Payments are disabled in this environment",
};

export function nrMessage(code: NrCode, detail?: string): string {
  const base = MESSAGES[code];
  return detail ? `${base}: ${detail}` : base;
}
