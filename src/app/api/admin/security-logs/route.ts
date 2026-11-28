import { NextRequest } from "next/server";
import { db } from "@/lib/db";
import { requireAdmin } from "@/lib/auth";
import { apiFail, apiOk, handleRoute } from "@/lib/api";
import { pageParamSchema, severityParamSchema } from "@/lib/validators";
import { NR } from "@/contracts/errors";

const PAGE_SIZE = 30;

export async function GET(req: NextRequest) {
  return handleRoute(async () => {
    await requireAdmin();
    const { searchParams } = new URL(req.url);

    const pageParsed = pageParamSchema.safeParse(searchParams.get("page") ?? undefined);
    if (!pageParsed.success) {
      return apiFail("Invalid query parameter: page", 422, { code: NR.INVALID_QUERY_PARAM });
    }
    const page = pageParsed.data;

    const severityRaw = searchParams.get("severity");
    const severityParsed = severityParamSchema.safeParse(severityRaw);
    if (severityRaw && !severityParsed.success) {
      return apiFail("Invalid query parameter: severity", 422, {
        code: NR.INVALID_QUERY_PARAM,
      });
    }

    const where = severityParsed.success ? { severity: severityParsed.data } : {};

    const [total, logs, warnCount, critCount] = await Promise.all([
      db.securityLog.count({ where }),
      db.securityLog.findMany({
        where,
        orderBy: { createdAt: "desc" },
        skip: (page - 1) * PAGE_SIZE,
        take: PAGE_SIZE,
        include: { user: { select: { email: true } } },
      }),
      db.securityLog.count({ where: { severity: "WARN" } }),
      db.securityLog.count({ where: { severity: "CRITICAL" } }),
    ]);

    return apiOk({
      logs,
      total,
      page,
      pageSize: PAGE_SIZE,
      counters: { warnings: warnCount, critical: critCount },
    });
  });
}
