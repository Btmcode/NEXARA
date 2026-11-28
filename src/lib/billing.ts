import { db } from "@/lib/db";
import { payoutFor, grossForSeconds, formatUsd, type Micros } from "@/contracts/money";
import { getCommissionTiers } from "@/lib/settings";
import { logSecurityEvent } from "@/lib/audit";

const MIN_ACCRUAL_SECONDS = 1;
const SECONDS_PER_HOUR = 3_600n;

interface AccrualOutcome {
  status: "skipped" | "metered" | "billed" | "autostopped";
  gross: Micros;
}

/**
 * Accrues usage for RUNNING pods with exact micro-dollar integer math.
 *
 * Per pod, in a single transaction:
 *  1. optimistic meter lock on lastAccrualAt (prevents double-billing across
 *     concurrent accrual passes),
 *  2. gross = floor(price x totalAccruedSeconds / 3600) - alreadyAccrued, so
 *     seconds accumulate exactly and the sub-micro remainder is carried in the
 *     accrued totals instead of being lost per tick,
 *  3. conditional atomic balance debit (updateMany where balance >= gross),
 *  4. UsageRecord + SUCCEEDED USAGE Transaction + balanced LedgerEntry triplet
 *     on success; UsageRecord(billed=false) + FAILED Transaction + auto-stop
 *     plus WARN audit on insufficient balance.
 */
export async function accruePods(userId?: string): Promise<void> {
  const now = Date.now();
  const pods = await db.pod.findMany({
    where: {
      status: "RUNNING",
      terminatedAt: null,
      ...(userId ? { userId } : {}),
    },
    include: { gpuOffer: { select: { cloudType: true } } },
  });
  if (!pods.length) return;

  const tiers = await getCommissionTiers();

  for (const pod of pods) {
    let outcome: AccrualOutcome;
    try {
      outcome = await accrueOne(pod, now, tiers);
    } catch {
      continue;
    }
    if (outcome.status === "autostopped") {
      await logSecurityEvent({
        userId: pod.userId,
        action: "billing.auto_stop",
        severity: "WARN",
        detail: `${pod.name} auto-stopped: balance could not cover ${formatUsd(outcome.gross, 4)} (${outcome.gross} micros) of accrued usage`,
      });
    }
  }
}

async function accrueOne(
  pod: {
    id: string;
    userId: string;
    name: string;
    listedPriceMicros: bigint;
    accruedCostMicros: bigint;
    accruedSeconds: number;
    lastAccrualAt: Date;
    gpuOffer: { cloudType: string };
  },
  nowMs: number,
  tiers: { community: number; secure: number; serverless: number }
): Promise<AccrualOutcome> {
  const lastMs = pod.lastAccrualAt.getTime();
  const seconds = Math.floor((nowMs - lastMs) / 1000);
  if (seconds < MIN_ACCRUAL_SECONDS) return { status: "skipped", gross: 0n };

  // advance the anchor by whole seconds only; the sub-second remainder stays
  // in lastAccrualAt so no metered time is ever dropped
  const newAnchor = new Date(lastMs + seconds * 1000);
  const billedAt = new Date(nowMs);
  const totalSeconds = pod.accruedSeconds + seconds;

  const targetGross =
    (pod.listedPriceMicros * BigInt(totalSeconds)) / SECONDS_PER_HOUR;
  const gross = targetGross - pod.accruedCostMicros;
  if (gross < 0n) return { status: "skipped", gross: 0n };

  const bps =
    pod.gpuOffer.cloudType === "SECURE"
      ? tiers.secure
      : pod.gpuOffer.cloudType === "SERVERLESS"
        ? tiers.serverless
        : tiers.community;

  return db.$transaction(async (tx) => {
    const meter = await tx.pod.updateMany({
      where: { id: pod.id, lastAccrualAt: pod.lastAccrualAt, status: "RUNNING" },
      data: { lastAccrualAt: newAnchor, accruedSeconds: totalSeconds },
    });
    if (meter.count === 0) return { status: "skipped", gross: 0n };

    if (gross === 0n) return { status: "metered", gross: 0n };

    const { payout, commission } = payoutFor(gross, bps);

    const debited = await tx.user.updateMany({
      where: { id: pod.userId, balance: { gte: gross } },
      data: { balance: { decrement: gross } },
    });

    if (debited.count === 0) {
      const holder = await tx.user.findUniqueOrThrow({
        where: { id: pod.userId },
        select: { balance: true },
      });
      await tx.usageRecord.create({
        data: {
          podId: pod.id,
          userId: pod.userId,
          seconds,
          grossMicros: gross,
          commissionRateBps: bps,
          commissionMicros: 0n,
          payoutMicros: 0n,
          billed: false,
          billedAt,
        },
      });
      await tx.transaction.create({
        data: {
          userId: pod.userId,
          podId: pod.id,
          type: "USAGE",
          status: "FAILED",
          amountMicros: 0n,
          balanceAfterMicros: holder.balance,
          commissionRateBps: bps,
          description: `Insufficient balance for ${pod.name} usage (${seconds}s)`,
        },
      });
      await tx.pod.updateMany({
        where: { id: pod.id, status: "RUNNING" },
        data: { status: "STOPPED", stoppedAt: billedAt },
      });
      return { status: "autostopped", gross };
    }

    const updated = await tx.user.findUniqueOrThrow({
      where: { id: pod.userId },
      select: { balance: true },
    });

    await tx.usageRecord.create({
      data: {
        podId: pod.id,
        userId: pod.userId,
        seconds,
        grossMicros: gross,
        commissionRateBps: bps,
        commissionMicros: commission,
        payoutMicros: payout,
        billed: true,
        billedAt,
      },
    });

    const usageTx = await tx.transaction.create({
      data: {
        userId: pod.userId,
        podId: pod.id,
        type: "USAGE",
        status: "SUCCEEDED",
        amountMicros: -gross,
        balanceAfterMicros: updated.balance,
        commissionRateBps: bps,
        commissionMicros: commission,
        payoutMicros: payout,
        description: `${pod.name} usage (${seconds}s)`,
      },
    });

    await tx.ledgerEntry.createMany({
      data: [
        {
          transactionId: usageTx.id,
          account: "USER_BALANCE",
          direction: "DEBIT",
          amountMicros: gross,
        },
        {
          transactionId: usageTx.id,
          account: "PROVIDER_PAYABLE",
          direction: "CREDIT",
          amountMicros: payout,
        },
        {
          transactionId: usageTx.id,
          account: "PLATFORM_REVENUE",
          direction: "CREDIT",
          amountMicros: commission,
        },
      ],
    });

    await tx.pod.update({
      where: { id: pod.id },
      data: { accruedCostMicros: { increment: gross } },
    });

    return { status: "billed", gross };
  });
}

/** Unbilled-but-elapsed micros for a RUNNING pod (display estimate). */
export function pendingMicros(pod: {
  listedPriceMicros: bigint;
  accruedCostMicros: bigint;
  accruedSeconds: number;
  lastAccrualAt: Date;
}): Micros {
  const live = Math.floor((Date.now() - pod.lastAccrualAt.getTime()) / 1000);
  if (live <= 0) return 0n;
  const target = grossForSeconds(pod.listedPriceMicros, pod.accruedSeconds + live);
  const pending = target - pod.accruedCostMicros;
  return pending > 0n ? pending : 0n;
}
