import { NextRequest } from "next/server";
import { db } from "@/lib/db";
import { requireAdmin } from "@/lib/auth";
import { apiFail, apiOk, handleRoute } from "@/lib/api";
import { adminUpdateUserSchema } from "@/lib/validators";
import { logSecurityEvent } from "@/lib/audit";
import { clientIp } from "@/lib/rate-limit";

export async function PATCH(
  req: NextRequest,
  ctx: { params: Promise<{ id: string }> }
) {
  return handleRoute(async () => {
    const admin = await requireAdmin();
    const { id } = await ctx.params;
    const ip = clientIp(req.headers);

    const body = await req.json().catch(() => null);
    const parsed = adminUpdateUserSchema.safeParse(body);
    if (!parsed.success) {
      return apiFail(parsed.error.issues[0]?.message || "Invalid input", 422);
    }

    const target = await db.user.findUnique({ where: { id } });
    if (!target) {
      return apiFail("User not found", 404);
    }

    if (target.id === admin.id && parsed.data.role === "USER") {
      return apiFail("You cannot demote your own admin account", 400);
    }
    if (target.id === admin.id && parsed.data.status === "SUSPENDED") {
      return apiFail("You cannot suspend your own account", 400);
    }

    const data: Record<string, unknown> = {};
    if (parsed.data.balance !== undefined) data.balance = parsed.data.balance;
    if (parsed.data.role !== undefined) data.role = parsed.data.role;
    if (parsed.data.status !== undefined) data.status = parsed.data.status;

    if (parsed.data.balance !== undefined && Math.abs(parsed.data.balance - target.balance) > 0.0001) {
      const delta = parsed.data.balance - target.balance;
      await db.transaction.create({
        data: {
          userId: target.id,
          type: "ADJUSTMENT",
          status: "COMPLETED",
          amount: Math.round(delta * 10000) / 10000,
          description: `Manual balance adjustment by admin (${admin.email})`,
          balanceAfter: parsed.data.balance,
        },
      });
    }

    const updated = await db.user.update({ where: { id }, data });

    await logSecurityEvent({
      userId: admin.id,
      action: "admin.user.update",
      severity: "NOTICE",
      ip,
      userAgent: req.headers.get("user-agent") ?? "",
      detail: `Admin ${admin.email} updated ${target.email}: ${JSON.stringify(parsed.data)}`,
    });

    return apiOk({
      user: {
        id: updated.id,
        email: updated.email,
        role: updated.role,
        status: updated.status,
        balance: updated.balance,
      },
    });
  });
}
