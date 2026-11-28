export interface SessionUser {
  id: string;
  email: string;
  name: string;
  role: string;
  status?: string;
  balance: number;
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
  pricePerHour: number;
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
  pricePerHour: number;
  containerDiskGb: number;
  volumeDiskGb: number;
  accruedCost: number;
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

export interface Transaction {
  id: string;
  userId: string;
  podId: string | null;
  type: string;
  status: string;
  amount: number;
  grossAmount: number;
  commissionAmount: number;
  providerPayout: number;
  commissionRate: number;
  description: string;
  balanceAfter: number;
  createdAt: string;
  user?: { email: string; name: string };
}

export interface BillingSummary {
  balance: number;
  totalSpent: number;
  commissionPaid: number;
  totalDeposited: number;
  activePods: number;
  burnPerHour: number;
  pendingUsage: number;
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
    grossVolume: number;
    commissionEarned: number;
    providerPayouts: number;
    totalTopups: number;
    usageEvents: number;
    commissionRate: number;
  };
  revenueByDay: Array<{ day: string; gross: number; commission: number }>;
  topGpus: Array<{ name: string; gross: number; commission: number; jobs: number }>;
}

export interface PlatformMetrics {
  gpuModels: number;
  totalGpus: number;
  regions: number;
  totalUsers: number;
  runningPods: number;
  startingPrice: number;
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

export function money(n: number, digits = 2): string {
  return `$${n.toFixed(digits)}`;
}

export function priceLabel(n: number): string {
  return `$${n < 0.1 ? n.toFixed(3) : n.toFixed(2)}`;
}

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
  NOTICE: "text-[#61d9a8]",
  WARNING: "text-[#f0b23e]",
  CRITICAL: "text-[#e46a6a]",
};

export function statusDot(status: string): string {
  switch (status) {
    case "RUNNING":
      return "bg-[#a8e34c]";
    case "STARTING":
      return "bg-[#f0b23e]";
    case "STOPPED":
    case "STOPPING":
      return "bg-[#6b7280]";
    case "FAILED":
      return "bg-[#e46a6a]";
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
