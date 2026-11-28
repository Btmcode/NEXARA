import { NextRequest } from "next/server";
import { db } from "@/lib/db";
import { verifyPassword, setSessionCookie } from "@/lib/auth";
import { apiFail, apiOk, handleRoute } from "@/lib/api";
import { loginSchema } from "@/lib/validators";
import { rateLimit, peekRateLimit, clientIp } from "@/lib/rate-limit";
import { logSecurityEvent } from "@/lib/audit";

export async function POST(req: NextRequest) {
  return handleRoute(async () => {
    const ip = clientIp(req.headers);
    const ua = req.headers.get("user-agent") ?? "";

    const rl = rateLimit(`login:ip:${ip}`, 20, 15 * 60 * 1000);
    if (!rl.ok) {
      await logSecurityEvent({
        action: "auth.login.rate_limited",
        severity: "WARNING",
        ip,
        userAgent: ua,
        detail: "IP rate limit exceeded on login endpoint",
      });
      return apiFail("Too many login attempts. Try again later.", 429, {
        retryAfter: rl.retryAfterSec,
      });
    }

    const body = await req.json().catch(() => null);
    const parsed = loginSchema.safeParse(body);
    if (!parsed.success) {
      return apiFail("Invalid email or password", 401);
    }
    const { email, password } = parsed.data;

    const user = await db.user.findUnique({ where: { email } });

    const genericFailure = apiFail("Invalid email or password", 401);
    if (!user) {
      rateLimit(`login:fail:${ip}`, 10, 15 * 60 * 1000);
      await logSecurityEvent({
        action: "auth.login.failed",
        severity: "WARNING",
        ip,
        userAgent: ua,
        detail: `Unknown email: ${email}`,
      });
      return genericFailure;
    }

    const lockout = peekRateLimit(`login:fail:${ip}:${email}`, 10);
    if (!lockout.ok) {
      await logSecurityEvent({
        userId: user.id,
        action: "auth.login.lockout",
        severity: "CRITICAL",
        ip,
        userAgent: ua,
        detail: `Brute-force lockout active for ${email} — valid credentials also rejected for ${lockout.retryAfterSec}s`,
      });
      return apiFail("Too many failed attempts. Try again later.", 429, {
        retryAfter: lockout.retryAfterSec,
      });
    }

    if (!verifyPassword(password, user.passwordHash)) {
      const failRl = rateLimit(`login:fail:${ip}:${email}`, 10, 15 * 60 * 1000);
      await logSecurityEvent({
        userId: user.id,
        action: "auth.login.failed",
        severity: failRl.ok ? "WARNING" : "CRITICAL",
        ip,
        userAgent: ua,
        detail: `Bad password for ${email}${failRl.ok ? ` (${failRl.remaining} attempts left before lockout)` : " — lockout now active"}`,
      });
      return genericFailure;
    }

    if (user.status !== "ACTIVE") {
      await logSecurityEvent({
        userId: user.id,
        action: "auth.login.blocked",
        severity: "CRITICAL",
        ip,
        userAgent: ua,
        detail: `Suspended account attempted login: ${email}`,
      });
      return apiFail("This account has been suspended", 403);
    }

    await setSessionCookie(user.id);
    await db.user.update({
      where: { id: user.id },
      data: { lastLoginAt: new Date() },
    });
    await logSecurityEvent({
      userId: user.id,
      action: "auth.login",
      severity: "INFO",
      ip,
      userAgent: ua,
    });

    return apiOk({
      user: {
        id: user.id,
        email: user.email,
        name: user.name,
        role: user.role,
        balance: user.balance,
      },
    });
  });
}
