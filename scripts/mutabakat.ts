// Operational reconciliation tool (DEC-016). Compares each user's balance
// against the signed sum of their USER_BALANCE ledger entries and reports
// drift in micros. Non-zero drift means the ledger is out of sync with the
// account state and must be treated as a CRITICAL billing incident.
//
// Usage: bun run scripts/mutabakat.ts
import { PrismaClient } from "@prisma/client";

const db = new PrismaClient();

interface Row {
  userId: string;
  email: string;
  balance: bigint;
  credited: bigint;
  debited: bigint;
  drift: bigint;
}

async function main() {
  const [users, agg] = await Promise.all([
    db.user.findMany({ select: { id: true, email: true, balance: true } }),
    db.ledgerEntry.groupBy({
      by: ["transactionId"],
      where: { account: "USER_BALANCE" },
    }),
  ]);
  void agg;

  const entries = await db.ledgerEntry.findMany({
    where: { account: "USER_BALANCE" },
    select: { transactionId: true, direction: true, amountMicros: true },
  });
  const txUsers = await db.transaction.findMany({
    select: { id: true, userId: true },
  });
  const ownerByTx = new Map(txUsers.map((t) => [t.id, t.userId] as const));

  const perUser = new Map<string, { credited: bigint; debited: bigint }>();
  for (const e of entries) {
    const owner = ownerByTx.get(e.transactionId);
    if (!owner) continue;
    const row = perUser.get(owner) ?? { credited: 0n, debited: 0n };
    if (e.direction === "CREDIT") row.credited += e.amountMicros;
    else row.debited += e.amountMicros;
    perUser.set(owner, row);
  }

  let totalDrift = 0n;
  const rows: Row[] = users.map((u) => {
    const row = perUser.get(u.id) ?? { credited: 0n, debited: 0n };
    const ledger = row.credited - row.debited;
    const drift = u.balance - ledger;
    totalDrift += drift;
    return { userId: u.id, email: u.email, balance: u.balance, credited: row.credited, debited: row.debited, drift };
  });

  const usd = (m: bigint) => `$${(Number(m) / 1_000_000).toFixed(4)}`;
  for (const r of rows) {
    const ledger = r.credited - r.debited;
    const drift = r.balance - ledger;
    const mark = drift === 0n ? "ok" : "DRIFT";
    console.log(
      `${mark.padEnd(5)} ${r.email.padEnd(24)} balance=${usd(r.balance).padStart(12)} ledger=${usd(ledger).padStart(12)} drift=${drift} micros`
    );
  }

  if (totalDrift === 0n) {
    console.log(`MUTABAKAT OK — ${rows.length} users, total drift 0 micros`);
  } else {
    console.error(`MUTABAKAT FAILED — total drift ${totalDrift} micros (CRITICAL)`);
    process.exitCode = 1;
  }
}

main()
  .catch((err) => {
    console.error(err);
    process.exitCode = 1;
  })
  .finally(() => db.$disconnect());
