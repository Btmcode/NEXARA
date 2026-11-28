import { db } from "@/lib/db";

const DEFAULTS: Record<string, string> = {
  commissionRate: "0.20",
  minTopup: "5",
  maintenanceMode: "false",
};

export async function getSettings(): Promise<Record<string, string>> {
  const rows = await db.platformSetting.findMany();
  const out: Record<string, string> = { ...DEFAULTS };
  for (const row of rows) out[row.key] = row.value;
  return out;
}

export async function getCommissionRate(): Promise<number> {
  const s = await getSettings();
  return Number(s.commissionRate) || 0.2;
}

export async function setSetting(key: string, value: string) {
  await db.platformSetting.upsert({
    where: { key },
    update: { value },
    create: { key, value },
  });
}
