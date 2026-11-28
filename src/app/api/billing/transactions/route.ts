import { NextRequest } from "next/server";
import { db } from "@/lib/db";
import { requireUser } from "@/lib/auth";
import { apiOk, handleRoute } from "@/lib/api";

export async function GET(req: NextRequest) {
  return handleRoute(async () => {
    const user = await requireUser();
    const { searchParams } = new URL(req.url);
    const type = searchParams.get("type");
    const page = Math.max(1, Number(searchParams.get("page") || 1));
    const pageSize = 20;

    const where = {
      userId: user.id,
      ...(type && ["TOPUP", "USAGE", "REFUND", "ADJUSTMENT", "BONUS"].includes(type)
        ? { type }
        : {}),
    };

    const [total, txs] = await Promise.all([
      db.transaction.count({ where }),
      db.transaction.findMany({
        where,
        orderBy: { createdAt: "desc" },
        skip: (page - 1) * pageSize,
        take: pageSize,
      }),
    ]);

    return apiOk({ transactions: txs, total, page, pageSize });
  });
}
