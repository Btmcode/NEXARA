import { NextRequest } from "next/server";
import { db } from "@/lib/db";
import {
  hashPassword,
  setSessionCookie,
  generateApiKey,
} from "@/lib/auth";
import { apiFail, apiOk, handleRoute } from "@/lib/api";
import { registerSchema } from "@/lib/validators";
import { rateLimit, clientIp } from "@/lib/rate-limit";
import { logSecurityEvent } from "@/lib/audit";

export async function POST(req: NextRequest) {
  return handleRoute(async () => {
    const ip = clientIp(req.headers);
    const rl = rateLimit(`register:${ip}`, 5, 60 * 60 * 1000);
    if (!rl.ok) {
      await logSecurityEvent({
        action: "auth.register.rate_limited",
        severity: "WARNING",
        ip,
        userAgent: req.headers.get("user-agent") ?? "",
      });
      return apiFail("Too many registration attempts. Try again later.", 429, {
        retryAfter: rl.retryAfterSec,
      });
    }

    const body = await req.json().catch(() => null);
    const parsed = registerSchema.safeParse(body);
    if (!parsed.success) {
      return apiFail(parsed.error.issues[0]?.message || "Invalid input", 422);
    }
    const { name, email, password } = parsed.data;

    const existing = await db.user.findUnique({ where: { email } });
    if (existing) {
      return apiFail("An account with this email already exists", 409);
    }

    const user = await db.user.create({
      data: {
        name,
        email,
        passwordHash: hashPassword(password),
        balance: 0,
        apiKey: generateApiKey(),
      },
    });

    await db.transaction.create({
      data: {
        userId: user.id,
        type: "BONUS",
        status: "COMPLETED",
        amount: 0,
        description: "Account created",
        balanceAfter: 0,
      },
    });

    await setSessionCookie(user.id);
    await logSecurityEvent({
      userId: user.id,
      action: "auth.register",
      severity: "INFO",
      ip,
      userAgent: req.headers.get("user-agent") ?? "",
      detail: `New account: ${email}`,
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
