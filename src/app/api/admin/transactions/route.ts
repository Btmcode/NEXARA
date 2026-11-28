import { NextRequest } from "next/server";
import { db } from "@/lib/db";
import { requireAdmin } from "@/lib/auth";
import { apiOk, handleRoute } from "@/lib/api";

export async function GET(req: NextRequest) {
  return handleRoute(async () => {
    await requireAdmin();
    const { searchParams } = new URL(req.url);
    const type = searchParams.get("type");
    const page = Math.max(1, Number(searchParams.get("page") || 1));
    const pageSize = 25;

    const where = type && type !== "ALL" ? { type } : {};

    const [total, txs, agg] = await Promise.all([
      db.transaction.count({ where }),
      db.transaction.findMany({
        where,
        orderBy: { createdAt: "desc" },
        skip: (page - 1) * pageSize,
        take: pageSize,
        include: { user: { select: { email: true, name: true } } },
      }),
      db.transaction.aggregate({
        where: { type: "USAGE", status: "COMPLETED" },
        _sum: { grossAmount: true, commissionAmount: true, providerPayout: true },
      }),
    ]);

    return apiOk({
      transactions: txs,
      total,
      page,
      pageSize,
      totals: {
        gross: Math.round((agg._sum.grossAmount ?? 0) * 10000) / 10000,
        commission: Math.round((agg._sum.commissionAmount ?? 0) * 10000) / 10000,
        providerPayout: Math.round((agg._sum.providerPayout ?? 0) * 10000) / 10000,
      },
    });
  });
}
