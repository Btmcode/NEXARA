import { createHash } from "crypto";
import { db } from "@/lib/db";

interface AuditInput {
  userId?: string | null;
  action: string;
  severity?: "INFO" | "WARN" | "CRITICAL";
  ip?: string;
  userAgent?: string;
  detail?: string;
}

type EntryFields = {
  userId: string;
  action: string;
  severity: "INFO" | "WARN" | "CRITICAL";
  ip: string;
  userAgent: string;
  detail: string;
  createdAt: string;
};

// Deterministic serialization for the hash chain: sorted keys, fixed shape.
function canonical(entry: EntryFields): string {
  const keys = Object.keys(entry).sort() as Array<keyof EntryFields>;
  const pairs = keys.map((k) => `${k}=${entry[k]}`);
  return pairs.join("\u001f");
}

// Append-only SecurityLog with a hash chain (DEC-005): each row commits to the
// previous row's hash plus its own canonical payload. Logging must never break
// the request path, so every failure mode stays fail-open-safe.
export async function logSecurityEvent(input: AuditInput): Promise<void> {
  const createdAt = new Date();
  const entry: EntryFields = {
    userId: input.userId ?? "",
    action: input.action,
    severity: input.severity ?? "INFO",
    ip: input.ip ?? "",
    userAgent: (input.userAgent ?? "").slice(0, 512),
    detail: (input.detail ?? "").slice(0, 2000),
    createdAt: createdAt.toISOString(),
  };

  for (let attempt = 0; attempt < 3; attempt += 1) {
    try {
      const prev = await db.securityLog.findFirst({
        orderBy: [{ createdAt: "desc" }, { id: "desc" }],
        select: { hash: true },
      });
      const prevHash = prev?.hash ?? "";
      const hash = createHash("sha256")
        .update(prevHash + canonical(entry))
        .digest("hex");
      await db.securityLog.create({
        data: {
          userId: input.userId || null,
          action: entry.action,
          severity: entry.severity,
          ip: entry.ip,
          userAgent: entry.userAgent,
          detail: entry.detail,
          prevHash: prevHash || null,
          hash,
          createdAt,
        },
      });
      return;
    } catch {
      // retry on transient write conflicts; give up silently after 3 attempts
    }
  }
}
