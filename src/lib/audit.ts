import { db } from "@/lib/db";

export async function logSecurityEvent(input: {
  userId?: string | null;
  action: string;
  severity?: "INFO" | "NOTICE" | "WARNING" | "CRITICAL";
  ip?: string;
  userAgent?: string;
  detail?: string;
}) {
  try {
    await db.securityLog.create({
      data: {
        userId: input.userId ?? null,
        action: input.action,
        severity: input.severity ?? "INFO",
        ip: input.ip ?? "",
        userAgent: (input.userAgent ?? "").slice(0, 512),
        detail: (input.detail ?? "").slice(0, 2000),
      },
    });
  } catch {
    // logging must never break the request path
  }
}
