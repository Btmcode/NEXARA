import { NextRequest } from "next/server";
import { db } from "@/lib/db";
import { requireAdmin } from "@/lib/auth";
import { apiFail, apiOk, handleRoute } from "@/lib/api";
import { accruePods } from "@/lib/billing";
import { pageParamSchema } from "@/lib/validators";
import { NR } from "@/contracts/errors";

const PAGE_SIZE = 20;

export async function GET(req: NextRequest) {
  return handleRoute(async () => {
    await requireAdmin();
    await accruePods();

    const { searchParams } = new URL(req.url);

    const pageParsed = pageParamSchema.safeParse(searchParams.get("page") ?? undefined);
    if (!pageParsed.success) {
      return apiFail("Invalid query parameter: page", 422, { code: NR.INVALID_QUERY_PARAM });
    }
    const page = pageParsed.data;

    const q = searchParams.get("q")?.trim().toLowerCase() || "";

    const where = q
      ? {
          OR: [
            { email: { contains: q } },
            { name: { contains: q } },
          ],
        }
      : {};

    const [total, users] = await Promise.all([
      db.user.count({ where }),
      db.user.findMany({
        where,
        orderBy: { createdAt: "desc" },
        skip: (page - 1) * PAGE_SIZE,
        take: PAGE_SIZE,
        select: {
          id: true,
          email: true,
          name: true,
          role: true,
          status: true,
          balance: true,
          lastLoginAt: true,
          createdAt: true,
          _count: { select: { pods: true } },
        },
      }),
    ]);

    const userIds = users.map((u) => u.id);
    const spendRows = await db.usageRecord.groupBy({
      by: ["userId"],
      where: { userId: { in: userIds }, billed: true },
      _sum: { grossMicros: true },
    });
    const spendMap = new Map(spendRows.map((r) => [r.userId, r._sum.grossMicros ?? 0n]));

    return apiOk({
      users: users.map((u) => ({
        ...u,
        totalSpent: spendMap.get(u.id) ?? 0n,
      })),
      total,
      page,
      pageSize: PAGE_SIZE,
    });
  });
}
