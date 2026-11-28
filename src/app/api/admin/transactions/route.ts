import { NextRequest } from "next/server";
import { db } from "@/lib/db";
import { requireAdmin } from "@/lib/auth";
import { apiFail, apiOk, handleRoute } from "@/lib/api";
import { pageParamSchema, transactionTypeParamSchema } from "@/lib/validators";
import { NR } from "@/contracts/errors";

const PAGE_SIZE = 25;

export async function GET(req: NextRequest) {
  return handleRoute(async () => {
    await requireAdmin();
    const { searchParams } = new URL(req.url);

    const pageParsed = pageParamSchema.safeParse(searchParams.get("page") ?? undefined);
    if (!pageParsed.success) {
      return apiFail("Invalid query parameter: page", 422, { code: NR.INVALID_QUERY_PARAM });
    }
    const page = pageParsed.data;

    const typeRaw = searchParams.get("type");
    const typeParsed = transactionTypeParamSchema.safeParse(typeRaw);
    if (typeRaw && !typeParsed.success) {
      return apiFail("Invalid query parameter: type", 422, { code: NR.INVALID_QUERY_PARAM });
    }

    const where = typeParsed.success ? { type: typeParsed.data } : {};

    const [total, txs, agg] = await Promise.all([
      db.transaction.count({ where }),
      db.transaction.findMany({
        where,
        orderBy: { createdAt: "desc" },
        skip: (page - 1) * PAGE_SIZE,
        take: PAGE_SIZE,
        include: { user: { select: { email: true, name: true } } },
      }),
      db.usageRecord.aggregate({
        where: { billed: true },
        _sum: { grossMicros: true, commissionMicros: true, payoutMicros: true },
      }),
    ]);

    return apiOk({
      transactions: txs,
      total,
      page,
      pageSize: PAGE_SIZE,
      totals: {
        gross: agg._sum.grossMicros ?? 0n,
        commission: agg._sum.commissionMicros ?? 0n,
        providerPayout: agg._sum.payoutMicros ?? 0n,
      },
    });
  });
}
