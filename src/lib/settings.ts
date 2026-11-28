import { db } from "@/lib/db";

const DEFAULTS: Record<string, string> = {
  commissionCommunity: "1500",
  commissionSecure: "2000",
  commissionServerless: "2000",
  minTopup: "5",
  maintenanceMode: "false",
};

export interface CommissionTiers {
  community: number;
  secure: number;
  serverless: number;
}

interface TierCache {
  at: number;
  tiers: CommissionTiers;
}

const CACHE_TTL_MS = 30_000;

const globalForSettings = globalThis as unknown as {
  __nexaraTierCache?: TierCache;
};

function parseBps(raw: string | undefined, fallback: number): number {
  if (raw === undefined || raw.trim() === "") return fallback;
  const n = Number(raw);
  if (!Number.isFinite(n)) return fallback;
  // legacy decimal form ("0.20") was written before the bps migration
  const bps = raw.includes(".") ? Math.round(n * 10_000) : Math.round(n);
  if (bps < 0 || bps > 5000) return fallback;
  return bps;
}

export async function getSettings(): Promise<Record<string, string>> {
  const rows = await db.platformSetting.findMany();
  const out: Record<string, string> = { ...DEFAULTS };
  for (const row of rows) out[row.key] = row.value;
  return out;
}

export async function getCommissionTiers(): Promise<CommissionTiers> {
  const cached = globalForSettings.__nexaraTierCache;
  if (cached && Date.now() - cached.at < CACHE_TTL_MS) return cached.tiers;

  const rows = await db.platformSetting.findMany();
  const map = new Map(rows.map((r) => [r.key, r.value] as const));
  const legacy = parseBps(map.get("commissionRate"), 2000);
  const secure = parseBps(map.get("commissionSecure"), legacy);
  const tiers: CommissionTiers = {
    community: parseBps(map.get("commissionCommunity"), secure),
    secure,
    serverless: parseBps(map.get("commissionServerless"), secure),
  };

  globalForSettings.__nexaraTierCache = { at: Date.now(), tiers };
  return tiers;
}

export function invalidateCommissionCache(): void {
  globalForSettings.__nexaraTierCache = undefined;
}

export async function tierBps(cloudType: string): Promise<number> {
  const tiers = await getCommissionTiers();
  if (cloudType === "SECURE") return tiers.secure;
  if (cloudType === "SERVERLESS") return tiers.serverless;
  return tiers.community;
}

export async function setSetting(key: string, value: string) {
  await db.platformSetting.upsert({
    where: { key },
    update: { value },
    create: { key, value },
  });
  invalidateCommissionCache();
}
