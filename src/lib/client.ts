import { formatUsd, formatUsdPerHour, signedFormatUsd, microsSign, microsToNumber } from "@/contracts/money";

export interface SessionUser {
  id: string;
  email: string;
  name: string;
  role: string;
  status?: string;
  balance: string;
  apiKey?: string;
  createdAt?: string;
}

export interface GpuOffer {
  id: string;
  name: string;
  model: string;
  vram: number;
  ram: number;
  vcpus: number;
  basePriceMicros: string;
  listedPriceMicros: string;
  cloudType: string;
  region: string;
  datacenter: string;
  provider: string;
  status: string;
  stock: number;
  bandwidthGbps: number;
}

export interface Pod {
  id: string;
  name: string;
  image: string;
  status: string;
  ports: string;
  endpoint: string;
  stockHold: boolean;
  listedPriceMicros: string;
  containerDiskGb: number;
  volumeDiskGb: number;
  accruedCostMicros: string;
  gpu: {
    id: string;
    name: string;
    model: string;
    vram: number;
    ram: number;
    vcpus: number;
    region: string;
    datacenter: string;
    cloudType: string;
  };
  startedAt: string;
  stoppedAt: string | null;
  createdAt: string;
}

export interface ServerlessEndpoint {
  id: string;
  name: string;
  image: string;
  status: string;
  workersMin: number;
  workersMax: number;
  idleTimeout: number;
  listedPriceMicros: string;
  stockHold: number;
  accruedCostMicros: string;
  idleCostMicros: string;
  activeCostMicros: string;
  totalRequests: number;
  pendingCount: number;
  runningCount: number;
  lastActivityAt: string;
  createdAt: string;
  gpu: {
    id: string;
    name: string;
    model: string;
    vram: number;
    ram: number;
    vcpus: number;
    region: string;
    datacenter: string;
    cloudType: string;
  };
}

export interface ServerlessRequest {
  id: string;
  status: string;
  executionMs: number;
  coldStartMs: number;
  grossMicros: string;
  billed: boolean;
  errorMessage: string;
  queuedAt: string;
  startedAt: string | null;
  completedAt: string | null;
}

export interface Transaction {
  id: string;
  userId: string;
  podId: string | null;
  type: string;
  status: string;
  amountMicros: string;
  balanceAfterMicros: string;
  commissionRateBps: number;
  commissionMicros: string;
  payoutMicros: string;
  description: string;
  createdAt: string;
  user?: { email: string; name: string };
}

export interface BillingSummary {
  balance: string;
  totalSpent: string;
  commissionPaid: string;
  totalDeposited: string;
  activePods: number;
  burnPerHour: string;
  pendingUsage: string;
  recentTransactions: Transaction[];
}

export interface SecurityLogEntry {
  id: string;
  userId: string | null;
  action: string;
  severity: string;
  ip: string;
  userAgent: string;
  detail: string;
  createdAt: string;
  user?: { email: string } | null;
}

export interface AdminStats {
  users: { total: number; active30d: number };
  pods: { running: number; total: number };
  inventory: { offers: number; totalGpus: number };
  revenue: {
    grossVolume: string;
    commissionEarned: string;
    providerPayouts: string;
    totalTopups: string;
    usageEvents: number;
    commissionRate: number;
  };
  revenueByDay: Array<{ day: string; gross: string; commission: string }>;
  topGpus: Array<{ name: string; gross: string; commission: string; jobs: number }>;
}

export interface PlatformMetrics {
  gpuModels: number;
  totalGpus: number;
  regions: number;
  totalUsers: number;
  runningPods: number;
  startingPrice: string;
}

export interface ApiResponse<T> {
  ok: boolean;
  data?: T;
  error?: string;
}

export async function apiFetch<T>(
  url: string,
  options?: RequestInit
): Promise<ApiResponse<T>> {
  try {
    const res = await fetch(url, {
      ...options,
      headers: {
        "Content-Type": "application/json",
        ...(options?.headers || {}),
      },
    });
    const json = await res.json().catch(() => ({ ok: false, error: "Malformed response" }));
    return json as ApiResponse<T>;
  } catch {
    return { ok: false, error: "Network error. Please retry." };
  }
}

// Money formatters: every money value crossing the API boundary is a
// micro-dollar string ("890000" = $0.89); formatting happens only here.
export function money(micros: string | null | undefined, digits = 2): string {
  return formatUsd(micros ?? "0", digits);
}

export function signedMoney(micros: string | null | undefined, digits = 2): string {
  return signedFormatUsd(micros ?? "0", digits);
}

export function priceLabel(micros: string | null | undefined): string {
  return formatUsdPerHour(micros ?? "0");
}

export function microsToUsd(micros: string | null | undefined): number {
  return microsToNumber(micros ?? "0");
}

export { microsSign };

export function durationLabel(seconds: number): string {
  if (seconds < 60) return `${Math.floor(seconds)}s`;
  if (seconds < 3600) return `${Math.floor(seconds / 60)}m ${Math.floor(seconds % 60)}s`;
  const h = Math.floor(seconds / 3600);
  const m = Math.floor((seconds % 3600) / 60);
  return `${h}h ${m}m`;
}

export function dateLabel(iso: string | Date): string {
  const d = typeof iso === "string" ? new Date(iso) : iso;
  return d.toLocaleString("en-GB", {
    day: "2-digit",
    month: "short",
    hour: "2-digit",
    minute: "2-digit",
  });
}

export const severityColor: Record<string, string> = {
  INFO: "text-muted-foreground",
  WARN: "text-[#f0b23e]",
  CRITICAL: "text-[#e46a6a]",
};

export function statusDot(status: string): string {
  switch (status) {
    case "RUNNING":
      return "bg-[#a8e34c]";
    case "STARTING":
    case "CREATING":
      return "bg-[#f0b23e]";
    case "STOPPED":
    case "TERMINATED":
      return "bg-[#6b7280]";
    case "ACTIVE":
      return "bg-[#a8e34c]";
    case "MAINTENANCE":
      return "bg-[#f0b23e]";
    case "RETIRED":
      return "bg-[#6b7280]";
    case "SUSPENDED":
      return "bg-[#e46a6a]";
    default:
      return "bg-[#6b7280]";
  }
}
