import { NextRequest } from "next/server";
import { db } from "@/lib/db";
import { requireUser } from "@/lib/auth";
import { apiFail, apiOk, handleRoute } from "@/lib/api";
import { pageParamSchema, transactionTypeParamSchema } from "@/lib/validators";
import { NR } from "@/contracts/errors";

const PAGE_SIZE = 20;

export async function GET(req: NextRequest) {
  return handleRoute(async () => {
    const user = await requireUser();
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

    const where = {
      userId: user.id,
      ...(typeParsed.success ? { type: typeParsed.data } : {}),
    };

    const [total, txs] = await Promise.all([
      db.transaction.count({ where }),
      db.transaction.findMany({
        where,
        orderBy: { createdAt: "desc" },
        skip: (page - 1) * PAGE_SIZE,
        take: PAGE_SIZE,
      }),
    ]);

    return apiOk({ transactions: txs, total, page, pageSize: PAGE_SIZE });
  });
}
