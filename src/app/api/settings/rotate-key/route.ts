import { NextRequest } from "next/server";
import { db } from "@/lib/db";
import { requireUser, generateApiKey } from "@/lib/auth";
import { apiFail, apiOk, handleRoute } from "@/lib/api";
import { rateLimit, clientIp } from "@/lib/rate-limit";
import { logSecurityEvent } from "@/lib/audit";

export async function POST(req: NextRequest) {
  return handleRoute(async () => {
    const user = await requireUser();
    const ip = clientIp(req.headers);

    const rl = rateLimit(`rotate-key:${user.id}`, 3, 10 * 60 * 1000);
    if (!rl.ok) {
      await logSecurityEvent({
        userId: user.id,
        action: "auth.rotate_key.limit",
        severity: "WARN",
        ip,
        userAgent: req.headers.get("user-agent") ?? "",
        detail: `API key rotation rejected — rate limit hit, retry in ${rl.retryAfterSec}s`,
      });
      return apiFail("Key rotation limit reached. Try again later.", 429);
    }

    const apiKey = generateApiKey();
    await db.user.update({ where: { id: user.id }, data: { apiKey } });

    await logSecurityEvent({
      userId: user.id,
      action: "account.api_key.rotated",
      severity: "INFO",
      ip,
      userAgent: req.headers.get("user-agent") ?? "",
    });

    return apiOk({ apiKey });
  });
}
