import { NextRequest } from "next/server";
import { db } from "@/lib/db";
import { requireAdmin } from "@/lib/auth";
import { apiOk, handleRoute } from "@/lib/api";

export async function GET(req: NextRequest) {
  return handleRoute(async () => {
    await requireAdmin();
    const { searchParams } = new URL(req.url);
    const severity = searchParams.get("severity");
    const page = Math.max(1, Number(searchParams.get("page") || 1));
    const pageSize = 30;

    const where =
      severity && severity !== "ALL"
        ? { severity }
        : {};

    const [total, logs] = await Promise.all([
      db.securityLog.count({ where }),
      db.securityLog.findMany({
        where,
        orderBy: { createdAt: "desc" },
        skip: (page - 1) * pageSize,
        take: pageSize,
        include: { user: { select: { email: true } } },
      }),
    ]);

    const [warnCount, critCount] = await Promise.all([
      db.securityLog.count({ where: { severity: "WARNING" } }),
      db.securityLog.count({ where: { severity: "CRITICAL" } }),
    ]);

    return apiOk({
      logs,
      total,
      page,
      pageSize,
      counters: { warnings: warnCount, critical: critCount },
    });
  });
}
