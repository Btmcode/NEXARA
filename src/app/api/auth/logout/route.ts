import { NextRequest } from "next/server";
import { clearSessionCookie, getSessionUser } from "@/lib/auth";
import { apiOk, handleRoute } from "@/lib/api";
import { logSecurityEvent } from "@/lib/audit";
import { clientIp } from "@/lib/rate-limit";

export async function POST(req: NextRequest) {
  return handleRoute(async () => {
    const user = await getSessionUser();
    await clearSessionCookie();
    if (user) {
      await logSecurityEvent({
        userId: user.id,
        action: "auth.logout",
        severity: "INFO",
        ip: clientIp(req.headers),
        userAgent: req.headers.get("user-agent") ?? "",
      });
    }
    return apiOk({ loggedOut: true });
  });
}
