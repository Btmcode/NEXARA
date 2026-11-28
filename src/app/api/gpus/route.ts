import { NextRequest } from "next/server";
import { db } from "@/lib/db";
import { apiOk, handleRoute } from "@/lib/api";

export async function GET(req: NextRequest) {
  return handleRoute(async () => {
    const { searchParams } = new URL(req.url);
    const cloudType = searchParams.get("cloudType");
    const region = searchParams.get("region");
    const minVram = Number(searchParams.get("minVram") || 0);
    const sort = searchParams.get("sort") || "price";
    const q = searchParams.get("q")?.trim().toLowerCase() || "";

    const offers = await db.gpuOffer.findMany({
      where: {
        status: "ACTIVE",
        ...(cloudType === "COMMUNITY" || cloudType === "SECURE"
          ? { cloudType }
          : {}),
        ...(region ? { region } : {}),
        ...(minVram > 0 ? { vram: { gte: minVram } } : {}),
      },
      orderBy:
        sort === "vram"
          ? [{ vram: "desc" }, { pricePerHour: "asc" }]
          : sort === "name"
            ? [{ name: "asc" }]
            : [{ pricePerHour: "asc" }],
    });

    const filtered = q
      ? offers.filter((o) =>
          `${o.name} ${o.model} ${o.region} ${o.datacenter}`.toLowerCase().includes(q)
        )
      : offers;

    return apiOk({ offers: filtered });
  });
}
