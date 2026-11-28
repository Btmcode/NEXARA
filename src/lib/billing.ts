import { db } from "@/lib/db";
import { getCommissionRate } from "@/lib/settings";

const MIN_ACCRUAL_SECONDS = 5;

export function computeCost(pricePerHour: number, seconds: number): number {
  const cost = (pricePerHour * seconds) / 3600;
  return Math.round(cost * 10000) / 10000;
}

/**
 * Accrues usage costs for running pods and charges the corresponding users.
 * Each processed pod produces a UsageRecord and a USAGE Transaction that
 * carries the commission split (platform keeps commissionRate, provider
 * receives the remainder), matching a marketplace revenue model.
 */
export async function accruePods(userId?: string): Promise<void> {
  const now = new Date();
  const where = {
    status: "RUNNING" as const,
    ...(userId ? { userId } : {}),
  };
  const pods = await db.pod.findMany({ where });

  const commissionRate = await getCommissionRate();

  for (const pod of pods) {
    const elapsedMs = now.getTime() - pod.lastAccruedAt.getTime();
    const seconds = Math.floor(elapsedMs / 1000);
    if (seconds < MIN_ACCRUAL_SECONDS) continue;

    const grossAmount = computeCost(pod.pricePerHour, seconds);
    if (grossAmount <= 0) continue;
    const commissionAmount = Math.round(grossAmount * commissionRate * 10000) / 10000;
    const providerPayout = Math.round((grossAmount - commissionAmount) * 10000) / 10000;

    const user = await db.user.findUnique({ where: { id: pod.userId } });
    if (!user) continue;

    const newBalance = Math.round((user.balance - grossAmount) * 10000) / 10000;
    const sufficient = newBalance >= 0;

    try {
      await db.$transaction(async (tx) => {
        await tx.pod.update({
          where: { id: pod.id },
          data: {
            accruedCost: { increment: grossAmount },
            lastAccruedAt: now,
          },
        });

        await tx.usageRecord.create({
          data: {
            podId: pod.id,
            userId: pod.userId,
            seconds,
            grossAmount,
            commissionRate,
            commissionAmount,
            providerPayout,
          },
        });

        if (sufficient) {
          await tx.user.update({
            where: { id: user.id },
            data: { balance: newBalance },
          });
          await tx.transaction.create({
            data: {
              userId: user.id,
              podId: pod.id,
              type: "USAGE",
              status: "COMPLETED",
              amount: -grossAmount,
              grossAmount,
              commissionAmount,
              providerPayout,
              commissionRate,
              description: `${pod.name} usage (${seconds}s)`,
              balanceAfter: newBalance,
            },
          });
        } else {
          await tx.transaction.create({
            data: {
              userId: user.id,
              podId: pod.id,
              type: "USAGE",
              status: "FAILED",
              amount: 0,
              grossAmount,
              commissionAmount: 0,
              providerPayout: 0,
              commissionRate,
              description: `Insufficient balance for ${pod.name} usage (${seconds}s)`,
              balanceAfter: user.balance,
            },
          });
        }
      });

      if (!sufficient) {
        await db.pod.update({
          where: { id: pod.id },
          data: { status: "STOPPED", stoppedAt: now },
        });
      }
    } catch {
      // retry on the next metering pass
    }
  }
}

export async function finalizePodBilling(podId: string): Promise<void> {
  await accruePods();
}

export function formatMoney(n: number): string {
  return `$${n.toFixed(4).replace(/0+$/, "").replace(/\.$/, "")}`;
}
