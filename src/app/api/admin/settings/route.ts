import { NextRequest } from "next/server";
import { requireAdmin } from "@/lib/auth";
import { apiFail, apiOk, handleRoute } from "@/lib/api";
import { adminUpdateSettingsSchema, zodMessage } from "@/lib/validators";
import { getSettings, setSetting } from "@/lib/settings";
import { logSecurityEvent } from "@/lib/audit";
import { clientIp } from "@/lib/rate-limit";

export async function GET() {
  return handleRoute(async () => {
    await requireAdmin();
    const settings = await getSettings();
    return apiOk({ settings });
  });
}

export async function PATCH(req: NextRequest) {
  return handleRoute(async () => {
    const admin = await requireAdmin();
    const ip = clientIp(req.headers);

    const body = await req.json().catch(() => null);
    const parsed = adminUpdateSettingsSchema.safeParse(body);
    if (!parsed.success) {
      return apiFail(zodMessage(parsed.error), 422);
    }

    const old = await getSettings();
    if (parsed.data.commissionRate !== undefined) {
      // writing the legacy key sets every tier; bps integer strings ("1500" = 15%)
      const bps = String(Math.round(parsed.data.commissionRate * 10_000));
      await setSetting("commissionCommunity", bps);
      await setSetting("commissionSecure", bps);
      await setSetting("commissionServerless", bps);
      await setSetting("commissionRate", bps);
    }
    if (parsed.data.minTopup !== undefined) {
      await setSetting("minTopup", String(parsed.data.minTopup));
    }
    if (parsed.data.maintenanceMode !== undefined) {
      await setSetting("maintenanceMode", String(parsed.data.maintenanceMode));
    }

    await logSecurityEvent({
      userId: admin.id,
      action: "admin.settings.update",
      severity: "CRITICAL",
      ip,
      userAgent: req.headers.get("user-agent") ?? "",
      detail: `Settings changed. Old: ${JSON.stringify(old)} New: ${JSON.stringify(parsed.data)}`,
    });

    const settings = await getSettings();
    return apiOk({ settings });
  });
}
