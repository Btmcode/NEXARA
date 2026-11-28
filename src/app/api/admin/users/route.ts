import { NextRequest } from "next/server";
import { db } from "@/lib/db";
import { requireAdmin } from "@/lib/auth";
import { apiOk, handleRoute } from "@/lib/api";
import { accruePods } from "@/lib/billing";

export async function GET(req: NextRequest) {
  return handleRoute(async () => {
    await requireAdmin();
    await accruePods();

    const { searchParams } = new URL(req.url);
    const q = searchParams.get("q")?.trim().toLowerCase() || "";
    const page = Math.max(1, Number(searchParams.get("page") || 1));
    const pageSize = 20;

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
        skip: (page - 1) * pageSize,
        take: pageSize,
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
    const spendRows = await db.transaction.groupBy({
      by: ["userId"],
      where: { userId: { in: userIds }, type: "USAGE", status: "COMPLETED" },
      _sum: { grossAmount: true },
    });
    const spendMap = new Map(spendRows.map((r) => [r.userId, r._sum.grossAmount ?? 0]));

    return apiOk({
      users: users.map((u) => ({
        ...u,
        totalSpent: Math.round((spendMap.get(u.id) ?? 0) * 10000) / 10000,
      })),
      total,
      page,
      pageSize,
    });
  });
}
