import { PrismaClient } from "@prisma/client";
import { randomBytes, scryptSync } from "crypto";

const db = new PrismaClient();

const MICROS = 1_000_000n;
const SECONDS_PER_HOUR = 3_600n;

function hashPassword(password: string): string {
  const salt = randomBytes(16).toString("hex");
  const derived = scryptSync(password, salt, 64).toString("hex");
  return `scrypt$${salt}$${derived}`;
}

function apiKey(): string {
  return `nx_live_${randomBytes(24).toString("hex")}`;
}

function toMicros(usd: number): bigint {
  return BigInt(Math.round(usd * Number(MICROS)));
}

function listedFromBase(base: bigint, rateBps: number): bigint {
  const num = base * (10_000n + BigInt(rateBps));
  return (num + 9_999n) / 10_000n;
}

function payoutFor(gross: bigint, rateBps: number): { payout: bigint; commission: bigint } {
  const payout = (gross * 10_000n) / (10_000n + BigInt(rateBps));
  return { payout, commission: gross - payout };
}

const GPU_CATALOG: Array<{
  name: string;
  model: string;
  vram: number;
  ram: number;
  vcpus: number;
  pricePerHour: number;
  bandwidth: number;
}> = [
  { name: "B300", model: "NVIDIA B300", vram: 288, ram: 251, vcpus: 32, pricePerHour: 8.99, bandwidth: 10 },
  { name: "B200", model: "NVIDIA B200", vram: 180, ram: 283, vcpus: 28, pricePerHour: 7.99, bandwidth: 10 },
  { name: "H200", model: "NVIDIA H200", vram: 141, ram: 276, vcpus: 24, pricePerHour: 5.29, bandwidth: 10 },
  { name: "RTX PRO 6000", model: "NVIDIA RTX PRO 6000 Blackwell", vram: 96, ram: 188, vcpus: 16, pricePerHour: 2.69, bandwidth: 5 },
  { name: "H100 NVL", model: "NVIDIA H100 NVL", vram: 94, ram: 94, vcpus: 16, pricePerHour: 3.19, bandwidth: 5 },
  { name: "H100 SXM", model: "NVIDIA H100 SXM", vram: 80, ram: 125, vcpus: 20, pricePerHour: 4.39, bandwidth: 5 },
  { name: "H100 PCIe", model: "NVIDIA H100 PCIe", vram: 80, ram: 188, vcpus: 16, pricePerHour: 2.89, bandwidth: 2.5 },
  { name: "A100 SXM", model: "NVIDIA A100 SXM", vram: 80, ram: 125, vcpus: 16, pricePerHour: 2.19, bandwidth: 2.5 },
  { name: "A100 PCIe", model: "NVIDIA A100 PCIe", vram: 80, ram: 117, vcpus: 8, pricePerHour: 2.09, bandwidth: 2.5 },
  { name: "RTX 5090", model: "NVIDIA RTX 5090", vram: 32, ram: 35, vcpus: 9, pricePerHour: 1.39, bandwidth: 2.5 },
  { name: "L40S", model: "NVIDIA L40S", vram: 48, ram: 94, vcpus: 16, pricePerHour: 1.09, bandwidth: 5 },
  { name: "RTX 6000 Ada", model: "NVIDIA RTX 6000 Ada", vram: 48, ram: 167, vcpus: 10, pricePerHour: 1.09, bandwidth: 2.5 },
  { name: "L40", model: "NVIDIA L40", vram: 48, ram: 94, vcpus: 8, pricePerHour: 0.82, bandwidth: 2.5 },
  { name: "RTX A6000", model: "NVIDIA RTX A6000", vram: 48, ram: 50, vcpus: 9, pricePerHour: 0.69, bandwidth: 2.5 },
  { name: "A40", model: "NVIDIA A40", vram: 48, ram: 50, vcpus: 9, pricePerHour: 0.59, bandwidth: 2.5 },
  { name: "L4", model: "NVIDIA L4", vram: 24, ram: 50, vcpus: 12, pricePerHour: 0.69, bandwidth: 2.5 },
  { name: "RTX 4090", model: "NVIDIA RTX 4090", vram: 24, ram: 41, vcpus: 6, pricePerHour: 0.89, bandwidth: 2.5 },
  { name: "RTX 3090", model: "NVIDIA RTX 3090", vram: 24, ram: 125, vcpus: 16, pricePerHour: 0.50, bandwidth: 2.5 },
];

const REGIONS: Array<{ code: string; label: string; dc: string; provider: string }> = [
  { code: "EU-RO-1", label: "Bucharest, RO", dc: "RO-1", provider: "Nexara Infrastructure" },
  { code: "EU-NL-1", label: "Amsterdam, NL", dc: "NL-1", provider: "Iron Lake Datacenters" },
  { code: "EU-GB-1", label: "London, GB", dc: "GB-1", provider: "Meridian Hosting" },
  { code: "US-GA-2", label: "Atlanta, GA", dc: "GA-2", provider: "Copper Valley Net" },
  { code: "US-CA-1", label: "Oakland, CA", dc: "CA-1", provider: "Pacific Rack Co" },
  { code: "US-OR-1", label: "Oregon, OR", dc: "OR-1", provider: "Nexara Infrastructure" },
  { code: "US-IL-1", label: "Chicago, IL", dc: "IL-1", provider: "Great Lakes Compute" },
  { code: "EU-FR-1", label: "Paris, FR", dc: "FR-1", provider: "Loire Systems" },
  { code: "TR-1", label: "Istanbul, TR", dc: "TR-1", provider: "Bosphorus Cloud" },
  { code: "AP-KR-2", label: "Seoul, KR", dc: "KR-2", provider: "Han River DC" },
];

function offersFor(
  gpu: (typeof GPU_CATALOG)[number],
  region: (typeof REGIONS)[number],
  cloudType: "COMMUNITY" | "SECURE",
  tierBps: number,
  stock: number
) {
  const basePriceMicros = toMicros(gpu.pricePerHour);
  return {
    name: gpu.name,
    model: gpu.model,
    vram: gpu.vram,
    ram: gpu.ram,
    vcpus: gpu.vcpus,
    basePriceMicros,
    listedPriceMicros: listedFromBase(basePriceMicros, tierBps),
    cloudType,
    region: region.code,
    datacenter: `${region.dc}-${Math.ceil(Math.random() * 3)}`,
    provider: region.provider,
    stock,
    bandwidthGbps: gpu.bandwidth,
  };
}

async function main() {
  console.log("Seeding Nexara platform...");

  const settingsData = [
    { key: "commissionCommunity", value: "1500" },
    { key: "commissionSecure", value: "2000" },
    { key: "commissionServerless", value: "2000" },
    { key: "minTopup", value: "5" },
    { key: "maintenanceMode", value: "false" },
  ];
  for (const s of settingsData) {
    await db.platformSetting.upsert({ where: { key: s.key }, update: {}, create: s });
  }

  const adminHash = hashPassword("Nx!Admin2024");
  const admin = await db.user.upsert({
    where: { email: "admin@nexara.io" },
    update: { role: "ADMIN" },
    create: {
      email: "admin@nexara.io",
      name: "Platform Operator",
      passwordHash: adminHash,
      role: "ADMIN",
      balance: 500_000_000n,
      apiKey: apiKey(),
    },
  });

  const adminDeposit = await db.transaction.findUnique({
    where: { idempotencyKey: "seed-deposit-admin" },
  });
  if (!adminDeposit) {
    const deposit = await db.transaction.create({
      data: {
        userId: admin.id,
        type: "DEPOSIT",
        status: "SUCCEEDED",
        amountMicros: 500_000_000n,
        balanceAfterMicros: 500_000_000n,
        idempotencyKey: "seed-deposit-admin",
        description: "Platform float deposit (seed)",
        createdAt: new Date(Date.now() - 21 * 24 * 3600 * 1000),
      },
    });
    await db.ledgerEntry.createMany({
      data: [
        { transactionId: deposit.id, account: "GATEWAY_CLEARING", direction: "DEBIT", amountMicros: 500_000_000n },
        { transactionId: deposit.id, account: "USER_BALANCE", direction: "CREDIT", amountMicros: 500_000_000n },
      ],
    });
  }

  const demoHash = hashPassword("Demo1234!");
  const demo = await db.user.upsert({
    where: { email: "demo@nexara.io" },
    update: {},
    create: {
      email: "demo@nexara.io",
      name: "Demo Developer",
      passwordHash: demoHash,
      role: "USER",
      balance: 0n,
      apiKey: apiKey(),
    },
  });

  const tiers = {
    community: Number((await db.platformSetting.findUnique({ where: { key: "commissionCommunity" } }))?.value ?? "1500"),
    secure: Number((await db.platformSetting.findUnique({ where: { key: "commissionSecure" } }))?.value ?? "2000"),
  };

  const offerCount = await db.gpuOffer.count();
  if (offerCount === 0) {
    const rows: ReturnType<typeof offersFor>[] = [];
    for (const gpu of GPU_CATALOG) {
      const communityRegions = [REGIONS[0], REGIONS[3], REGIONS[5]];
      const secureRegions = [REGIONS[1], REGIONS[4], REGIONS[8], REGIONS[9]];
      for (const r of communityRegions) {
        rows.push(offersFor(gpu, r, "COMMUNITY", tiers.community, 3 + Math.floor(Math.random() * 12)));
      }
      if (["H100 SXM", "H200", "B200", "A100 SXM", "RTX PRO 6000", "L40S", "A40", "RTX 4090"].includes(gpu.name)) {
        for (const r of secureRegions) {
          rows.push(offersFor(gpu, r, "SECURE", tiers.secure, 2 + Math.floor(Math.random() * 8)));
        }
      }
    }
    for (const row of rows) {
      await db.gpuOffer.create({ data: row });
    }
    console.log(`Created ${rows.length} GPU offers.`);
  }

  const secLogCount = await db.securityLog.count();
  if (secLogCount === 0) {
    const logs = [
      { userId: admin.id, action: "auth.login", severity: "INFO", ip: "10.0.4.21", userAgent: "Mozilla/5.0 (Macintosh)", detail: "Operator sign-in" },
      { userId: demo.id, action: "billing.topup", severity: "INFO", ip: "203.0.113.44", userAgent: "Mozilla/5.0 (Windows NT)", detail: "Top-up $250.00" },
      { userId: null, action: "auth.login.failed", severity: "WARN", ip: "198.51.100.7", userAgent: "python-requests/2.31", detail: "Unknown email: admin@nexara-probe.net" },
      { userId: null, action: "auth.login.rate_limited", severity: "CRITICAL", ip: "198.51.100.7", userAgent: "python-requests/2.31", detail: "Credential stuffing pattern blocked" },
      { userId: demo.id, action: "pod.deploy", severity: "INFO", ip: "203.0.113.44", userAgent: "Mozilla/5.0 (Windows NT)", detail: "RTX 4090 @ US-GA-2" },
      { userId: admin.id, action: "admin.settings.update", severity: "CRITICAL", ip: "10.0.4.21", userAgent: "Mozilla/5.0 (Macintosh)", detail: "commission tiers set to 2000 bps" },
    ];
    for (let i = 0; i < logs.length; i++) {
      await db.securityLog.create({
        data: { ...logs[i], createdAt: new Date(Date.now() - (logs.length - i) * 3600 * 1000) },
      });
    }
    console.log("Security logs seeded.");
  }

  const podCount = await db.pod.count();
  if (podCount === 0) {
    const offers = await db.gpuOffer.findMany({ where: { status: "ACTIVE" } });
    const rtx4090 = offers.find((o) => o.name === "RTX 4090" && o.cloudType === "COMMUNITY");
    if (rtx4090 && demo) {
      const depositMicros = 250_000_000n;
      const pod = await db.pod.create({
        data: {
          userId: demo.id,
          gpuOfferId: rtx4090.id,
          name: "sd-finetune-01",
          status: "RUNNING",
          stockHold: true,
          listedPriceMicros: rtx4090.listedPriceMicros,
          endpoint: "https://sd-finetune-01-a7x2.pods.nexara.io:8888",
          ports: "8888,22",
          startedAt: new Date(Date.now() - 14 * 24 * 3600 * 1000),
        },
      });
      await db.gpuOffer.update({ where: { id: rtx4090.id }, data: { stock: { decrement: 1 } } });

      const bps = tiers.community;

      const deposit = await db.transaction.create({
        data: {
          userId: demo.id,
          type: "DEPOSIT",
          status: "SUCCEEDED",
          amountMicros: depositMicros,
          balanceAfterMicros: depositMicros,
          idempotencyKey: "seed-deposit-demo",
          description: "Credit card deposit (simulated sandbox payment)",
          createdAt: new Date(Date.now() - 14 * 24 * 3600 * 1000),
        },
      });
      await db.ledgerEntry.createMany({
        data: [
          { transactionId: deposit.id, account: "GATEWAY_CLEARING", direction: "DEBIT", amountMicros: depositMicros },
          { transactionId: deposit.id, account: "USER_BALANCE", direction: "CREDIT", amountMicros: depositMicros },
        ],
      });

      // deterministic usage history: every event gets a UsageRecord + SUCCEEDED
      // USAGE Transaction + the balanced LedgerEntry triplet; the demo balance
      // is derived from the same running total so all invariants close.
      let running = depositMicros;
      let totalGross = 0n;
      let totalSeconds = 0;
      for (let d = 13; d >= 0; d--) {
        const events = 1 + ((d * 3) % 3);
        for (let e = 0; e < events; e++) {
          const seconds = 900 + ((d * 7 + e * 13) % 54) * 100;
          const gross = (rtx4090.listedPriceMicros * BigInt(seconds)) / SECONDS_PER_HOUR;
          if (gross <= 0n) continue;
          const { payout, commission } = payoutFor(gross, bps);
          const at = new Date(Date.now() - d * 24 * 3600 * 1000 - e * 5 * 3600 * 1000);
          running -= gross;
          totalGross += gross;
          totalSeconds += seconds;

          const usage = await db.usageRecord.create({
            data: {
              podId: pod.id,
              userId: demo.id,
              seconds,
              grossMicros: gross,
              commissionRateBps: bps,
              commissionMicros: commission,
              payoutMicros: payout,
              billed: true,
              billedAt: at,
            },
          });
          const tx = await db.transaction.create({
            data: {
              userId: demo.id,
              podId: pod.id,
              type: "USAGE",
              status: "SUCCEEDED",
              amountMicros: -gross,
              balanceAfterMicros: running,
              commissionRateBps: bps,
              commissionMicros: commission,
              payoutMicros: payout,
              description: `${pod.name} usage (${seconds}s)`,
              createdAt: at,
            },
          });
          await db.ledgerEntry.createMany({
            data: [
              { transactionId: tx.id, account: "USER_BALANCE", direction: "DEBIT", amountMicros: gross },
              { transactionId: tx.id, account: "PROVIDER_PAYABLE", direction: "CREDIT", amountMicros: payout },
              { transactionId: tx.id, account: "PLATFORM_REVENUE", direction: "CREDIT", amountMicros: commission },
            ],
          });
        }
      }

      await db.pod.update({
        where: { id: pod.id },
        data: { accruedCostMicros: totalGross, accruedSeconds: totalSeconds },
      });
      await db.user.update({
        where: { id: demo.id },
        data: { balance: running },
      });

      console.log(
        `Demo pod and usage history seeded: ${totalGross} micros billed over ${totalSeconds}s, ending balance ${running} micros.`
      );
    }
  }

  console.log("Seed complete.");
  console.log("Admin: admin@nexara.io / Nx!Admin2024");
  console.log("Demo:  demo@nexara.io / Demo1234!");
  await db.$disconnect();
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
