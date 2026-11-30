import { db } from "@/lib/db";
import { payoutFor, formatUsd, type Micros } from "@/contracts/money";
import { getCommissionTiers } from "@/lib/settings";
import { logSecurityEvent } from "@/lib/audit";
import type { ServerlessEndpoint, ServerlessRequest } from "@prisma/client";

const SECONDS_PER_HOUR = 3_600n;
// RunPod-style idle pricing: reserved workers bill at 1/6 of the listed rate
const IDLE_RATE_DENOMINATOR = 6n;
const MIN_IDLE_SECONDS = 1;
// simulated worker timings: cold pull 1200-2400ms, execution 2000-12000ms
const COLD_START_MIN_MS = 1_200;
const COLD_START_SPAN_MS = 1_201;
const EXECUTION_MIN_MS = 2_000;
const EXECUTION_SPAN_MS = 10_001;

type Tx = Parameters<Parameters<typeof db.$transaction>[0]>[0];

interface PauseInfo {
  reason: "request" | "idle";
  micros: Micros;
}

interface CompletionOutcome {
  status: "pending" | "settled" | "paused";
  gross: Micros;
}

/**
 * Serverless accrual pass, mirroring the accrueOne pattern from billing.ts:
 * one transaction per unit of work, conditional updateMany guards as
 * optimistic locks, conditional balance debit (updateMany where balance >= X,
 * decrement — never read-modify-write), and a balanced LedgerEntry triplet
 * for every SUCCEEDED usage transaction.
 *
 * Per ACTIVE endpoint, in order:
 *  1. execution pipeline — settle due RUNNING requests, then fill free worker
 *     slots from the QUEUED queue (oldest first, <= workersMax concurrent),
 *  2. idle accrual — skipped entirely for the pass when a RUNNING request
 *     exists; otherwise reserved workers (stockHold) bill at 1/6 rate on
 *     whole seconds elapsed since lastActivityAt, which then advances.
 *
 * On insufficient balance the endpoint pauses, reserved + borrowed stock is
 * released back to the offer, pending work is cancelled and a WARN audit
 * event (`billing.serverless_pause`) is emitted.
 */
export async function accrueServerless(userId?: string): Promise<void> {
  const now = Date.now();
  const endpoints = await db.serverlessEndpoint.findMany({
    where: {
      status: "ACTIVE",
      ...(userId ? { userId } : {}),
    },
    orderBy: { createdAt: "asc" },
  });
  if (!endpoints.length) return;

  const tiers = await getCommissionTiers();

  for (const endpoint of endpoints) {
    let paused: PauseInfo | null = null;
    try {
      paused = await processEndpoint(endpoint, now, tiers.serverless);
    } catch {
      continue; // retried on the next tick
    }
    if (paused) {
      await logSecurityEvent({
        userId: endpoint.userId,
        action: "billing.serverless_pause",
        severity: "WARN",
        detail: `${endpoint.name} paused: balance could not cover ${
          paused.reason === "request" ? "request execution" : "idle worker time"
        } of ${formatUsd(paused.micros, 4)} (${paused.micros} micros)`,
      });
    }
  }
}

async function processEndpoint(
  endpoint: ServerlessEndpoint,
  nowMs: number,
  bps: number
): Promise<PauseInfo | null> {
  // settle due executions first so freed worker slots can be reused this pass
  const pausedByRequest = await advanceRequests(endpoint, nowMs, bps);
  if (pausedByRequest) return pausedByRequest;

  // a RUNNING request blocks idle accrual for the whole pass
  const running = await db.serverlessRequest.count({
    where: { endpointId: endpoint.id, status: "RUNNING" },
  });
  if (running > 0) return null;

  const fresh = await db.serverlessEndpoint.findUnique({
    where: { id: endpoint.id },
  });
  if (!fresh || fresh.status !== "ACTIVE") return null;

  return accrueIdle(fresh, nowMs, bps);
}

/** Settle due RUNNING requests, then start QUEUED ones into free slots. */
async function advanceRequests(
  endpoint: ServerlessEndpoint,
  nowMs: number,
  bps: number
): Promise<PauseInfo | null> {
  const running = await db.serverlessRequest.findMany({
    where: { endpointId: endpoint.id, status: "RUNNING" },
    orderBy: { startedAt: "asc" },
  });

  // completions bump lastActivityAt, which doubles as the warm-start anchor
  let lastActivityMs = endpoint.lastActivityAt.getTime();

  for (const req of running) {
    const outcome = await completeOne(endpoint, req, nowMs, bps);
    if (outcome.status === "paused") {
      return { reason: "request", micros: outcome.gross };
    }
    if (outcome.status === "settled") lastActivityMs = nowMs;
  }

  let runningCount = await db.serverlessRequest.count({
    where: { endpointId: endpoint.id, status: "RUNNING" },
  });
  if (runningCount >= endpoint.workersMax) return null;

  const queued = await db.serverlessRequest.findMany({
    where: { endpointId: endpoint.id, status: "QUEUED" },
    orderBy: { queuedAt: "asc" },
    take: endpoint.workersMax - runningCount,
  });

  for (const req of queued) {
    const started = await startOne(endpoint, req, nowMs, lastActivityMs);
    if (!started) break; // no stock or raced — retry on the next tick
    runningCount += 1;
    if (runningCount >= endpoint.workersMax) break;
  }

  return null;
}

/**
 * QUEUED -> RUNNING. Workers beyond stockHold borrow one GPU unit from the
 * offer atomically (conditional decrement); if the offer has no stock the
 * request stays QUEUED and is retried on a later tick.
 */
async function startOne(
  endpoint: ServerlessEndpoint,
  req: ServerlessRequest,
  nowMs: number,
  lastActivityMs: number
): Promise<boolean> {
  const idleForMs = nowMs - lastActivityMs;
  const cold =
    endpoint.totalRequests === 0 || idleForMs > endpoint.idleTimeout * 1000;
  const coldStartMs = cold
    ? COLD_START_MIN_MS + Math.floor(Math.random() * COLD_START_SPAN_MS)
    : 0;
  const executionMs =
    EXECUTION_MIN_MS + Math.floor(Math.random() * EXECUTION_SPAN_MS);

  return db.$transaction(async (tx) => {
    let borrowed = false;
    if (endpoint.stockHold === 0) {
      const grab = await tx.gpuOffer.updateMany({
        where: { id: endpoint.gpuOfferId, stock: { gte: 1 }, status: "ACTIVE" },
        data: { stock: { decrement: 1 } },
      });
      if (grab.count === 0) return false;
      borrowed = true;
    }

    const lock = await tx.serverlessRequest.updateMany({
      where: { id: req.id, status: "QUEUED" },
      data: {
        status: "RUNNING",
        startedAt: new Date(nowMs),
        executionMs,
        coldStartMs,
        borrowed,
      },
    });
    if (lock.count === 0) {
      // another pass settled the transition — give the borrowed unit back
      if (borrowed) {
        await tx.gpuOffer.update({
          where: { id: endpoint.gpuOfferId },
          data: { stock: { increment: 1 } },
        });
      }
      return false;
    }
    return true;
  });
}

/**
 * RUNNING -> DONE when now - startedAt >= executionMs + coldStartMs.
 * gross = floor(listedPriceMicros x ceil(totalMs / 1000) / 3600).
 * Insufficient balance fails the request, pauses the endpoint and releases
 * every reserved or borrowed GPU unit; queued siblings are cancelled.
 */
async function completeOne(
  endpoint: ServerlessEndpoint,
  req: ServerlessRequest,
  nowMs: number,
  bps: number
): Promise<CompletionOutcome> {
  if (!req.startedAt) return { status: "pending", gross: 0n };
  const dueMs = req.startedAt.getTime() + req.executionMs + req.coldStartMs;
  if (nowMs < dueMs) return { status: "pending", gross: 0n };

  const billedAt = new Date(nowMs);
  const seconds = Math.ceil((req.executionMs + req.coldStartMs) / 1000);
  const gross = (endpoint.listedPriceMicros * BigInt(seconds)) / SECONDS_PER_HOUR;

  return db.$transaction(async (tx) => {
    // optimistic claim: only one pass may settle a RUNNING request
    const claim = await tx.serverlessRequest.updateMany({
      where: { id: req.id, status: "RUNNING" },
      data: { completedAt: billedAt },
    });
    if (claim.count === 0) return { status: "settled", gross: 0n };

    if (gross > 0n) {
      const debited = await tx.user.updateMany({
        where: { id: endpoint.userId, balance: { gte: gross } },
        data: { balance: { decrement: gross } },
      });

      if (debited.count === 0) {
        const holder = await tx.user.findUniqueOrThrow({
          where: { id: endpoint.userId },
          select: { balance: true },
        });
        await tx.transaction.create({
          data: {
            userId: endpoint.userId,
            type: "USAGE",
            status: "FAILED",
            amountMicros: 0n,
            balanceAfterMicros: holder.balance,
            commissionRateBps: bps,
            description: `Insufficient balance for ${endpoint.name} request (${seconds}s)`,
          },
        });
        await tx.serverlessRequest.updateMany({
          where: { id: req.id, status: "RUNNING" },
          data: { status: "FAILED", errorMessage: "Insufficient balance", billed: false },
        });
        // cancel siblings; RUNNING ones may hold borrowed stock
        const stuckBorrowed = await tx.serverlessRequest.findMany({
          where: { endpointId: endpoint.id, status: "RUNNING", borrowed: true, id: { not: req.id } },
          select: { id: true },
        });
        for (const stuck of stuckBorrowed) {
          await tx.gpuOffer.update({
            where: { id: endpoint.gpuOfferId },
            data: { stock: { increment: 1 } },
          });
        }
        await tx.serverlessRequest.updateMany({
          where: { endpointId: endpoint.id, status: { in: ["QUEUED", "RUNNING"] }, id: { not: req.id } },
          data: { status: "CANCELLED" },
        });
        await releaseHeldStock(tx, endpoint);
        if (req.borrowed) {
          await tx.gpuOffer.update({
            where: { id: endpoint.gpuOfferId },
            data: { stock: { increment: 1 } },
          });
        }
        await tx.serverlessEndpoint.updateMany({
          where: { id: endpoint.id, status: "ACTIVE" },
          data: { status: "PAUSED" },
        });
        return { status: "paused", gross };
      }

      const { payout, commission } = payoutFor(gross, bps);
      const updated = await tx.user.findUniqueOrThrow({
        where: { id: endpoint.userId },
        select: { balance: true },
      });

      await tx.serverlessRequest.updateMany({
        where: { id: req.id, status: "RUNNING" },
        data: {
          status: "DONE",
          grossMicros: gross,
          commissionRateBps: bps,
          commissionMicros: commission,
          payoutMicros: payout,
          billed: true,
        },
      });

      const usageTx = await tx.transaction.create({
        data: {
          userId: endpoint.userId,
          type: "USAGE",
          status: "SUCCEEDED",
          amountMicros: -gross,
          balanceAfterMicros: updated.balance,
          commissionRateBps: bps,
          commissionMicros: commission,
          payoutMicros: payout,
          description: `${endpoint.name} request (${seconds}s)`,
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

      await tx.serverlessEndpoint.update({
        where: { id: endpoint.id },
        data: {
          activeCostMicros: { increment: gross },
          accruedCostMicros: { increment: gross },
          totalRequests: { increment: 1 },
          lastActivityAt: billedAt,
        },
      });

      if (req.borrowed) {
        await tx.gpuOffer.update({
          where: { id: endpoint.gpuOfferId },
          data: { stock: { increment: 1 } },
        });
      }
      return { status: "settled", gross };
    }

    // gross === 0n (sub-micro duration x price): mark DONE with billed=false
    // and write NO transaction or ledger entries — zero-value usage never
    // moves money, so there is nothing to balance
    await tx.serverlessRequest.updateMany({
      where: { id: req.id, status: "RUNNING" },
      data: { status: "DONE", billed: false },
    });
    await tx.serverlessEndpoint.update({
      where: { id: endpoint.id },
      data: { totalRequests: { increment: 1 }, lastActivityAt: billedAt },
    });
    if (req.borrowed) {
      await tx.gpuOffer.update({
        where: { id: endpoint.gpuOfferId },
        data: { stock: { increment: 1 } },
      });
    }
    return { status: "settled", gross: 0n };
  });
}

/**
 * Idle accrual for reserved workers. idleGross =
 * floor(stockHold x listedPriceMicros x idleSeconds / 3600 / 6).
 * lastActivityAt is the idle anchor: it advances by whole seconds only when
 * nothing is running; when idleGross rounds to zero just advance the anchor.
 */
async function accrueIdle(
  endpoint: ServerlessEndpoint,
  nowMs: number,
  bps: number
): Promise<PauseInfo | null> {
  const anchorMs = endpoint.lastActivityAt.getTime();
  // the idle anchor must be strictly before the current tick
  if (anchorMs >= nowMs) return null;
  if (endpoint.stockHold <= 0) return null;

  const seconds = Math.floor((nowMs - anchorMs) / 1000);
  if (seconds < MIN_IDLE_SECONDS) return null;

  const newAnchor = new Date(anchorMs + seconds * 1000);
  const idleGross =
    (BigInt(endpoint.stockHold) * endpoint.listedPriceMicros * BigInt(seconds)) /
    (SECONDS_PER_HOUR * IDLE_RATE_DENOMINATOR);

  return db.$transaction(async (tx) => {
    const meter = await tx.serverlessEndpoint.updateMany({
      where: { id: endpoint.id, status: "ACTIVE", lastActivityAt: endpoint.lastActivityAt },
      data: { lastActivityAt: newAnchor },
    });
    if (meter.count === 0) return null;

    if (idleGross === 0n) return null; // anchor advanced, nothing to bill yet

    const debited = await tx.user.updateMany({
      where: { id: endpoint.userId, balance: { gte: idleGross } },
      data: { balance: { decrement: idleGross } },
    });

    if (debited.count === 0) {
      const holder = await tx.user.findUniqueOrThrow({
        where: { id: endpoint.userId },
        select: { balance: true },
      });
      await tx.transaction.create({
        data: {
          userId: endpoint.userId,
          type: "USAGE",
          status: "FAILED",
          amountMicros: 0n,
          balanceAfterMicros: holder.balance,
          commissionRateBps: bps,
          description: `Insufficient balance for ${endpoint.name} idle workers (${seconds}s)`,
        },
      });
      // release reserved workers, drop pending work, pause the endpoint
      const stuckBorrowed = await tx.serverlessRequest.findMany({
        where: { endpointId: endpoint.id, status: "RUNNING", borrowed: true },
        select: { id: true },
      });
      for (const stuck of stuckBorrowed) {
        await tx.gpuOffer.update({
          where: { id: endpoint.gpuOfferId },
          data: { stock: { increment: 1 } },
        });
      }
      await tx.serverlessRequest.updateMany({
        where: { endpointId: endpoint.id, status: { in: ["QUEUED", "RUNNING"] } },
        data: { status: "CANCELLED" },
      });
      await releaseHeldStock(tx, endpoint);
      await tx.serverlessEndpoint.updateMany({
        where: { id: endpoint.id, status: "ACTIVE" },
        data: { status: "PAUSED" },
      });
      return { reason: "idle" as const, micros: idleGross };
    }

    const { payout, commission } = payoutFor(idleGross, bps);
    const updated = await tx.user.findUniqueOrThrow({
      where: { id: endpoint.userId },
      select: { balance: true },
    });

    const usageTx = await tx.transaction.create({
      data: {
        userId: endpoint.userId,
        type: "USAGE",
        status: "SUCCEEDED",
        amountMicros: -idleGross,
        balanceAfterMicros: updated.balance,
        commissionRateBps: bps,
        commissionMicros: commission,
        payoutMicros: payout,
        description: `${endpoint.name} idle workers (${seconds}s)`,
      },
    });

    await tx.ledgerEntry.createMany({
      data: [
        {
          transactionId: usageTx.id,
          account: "USER_BALANCE",
          direction: "DEBIT",
          amountMicros: idleGross,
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

    await tx.serverlessEndpoint.update({
      where: { id: endpoint.id },
      data: {
        idleCostMicros: { increment: idleGross },
        accruedCostMicros: { increment: idleGross },
      },
    });

    return null;
  });
}

/**
 * Return the endpoint's reserved units (stockHold) to the offer. Guarded on
 * the hold count so a concurrent pause can never double-release stock.
 */
async function releaseHeldStock(tx: Tx, endpoint: ServerlessEndpoint): Promise<void> {
  if (endpoint.stockHold <= 0) return;
  const released = await tx.serverlessEndpoint.updateMany({
    where: { id: endpoint.id, stockHold: endpoint.stockHold },
    data: { stockHold: 0 },
  });
  if (released.count > 0) {
    await tx.gpuOffer.update({
      where: { id: endpoint.gpuOfferId },
      data: { stock: { increment: endpoint.stockHold } },
    });
  }
}
