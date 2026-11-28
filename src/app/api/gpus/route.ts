import { NextRequest } from "next/server";
import { db } from "@/lib/db";
import { apiFail, apiOk, handleRoute } from "@/lib/api";
import { NR } from "@/contracts/errors";

export async function GET(req: NextRequest) {
  return handleRoute(async () => {
    const { searchParams } = new URL(req.url);
    const cloudType = searchParams.get("cloudType");
    const region = searchParams.get("region");
    const sort = searchParams.get("sort") || "price";
    const q = searchParams.get("q")?.trim().toLowerCase() || "";

    const validCloud = !cloudType || cloudType === "COMMUNITY" || cloudType === "SECURE";
    const validSort = ["price", "vram", "name"].includes(sort);

    const minVramRaw = searchParams.get("minVram");
    let minVram = 0;
    if (minVramRaw) {
      const parsed = Number(minVramRaw);
      if (!Number.isInteger(parsed) || parsed < 0 || parsed > 512) {
        return apiFail("Invalid query parameter: minVram", 422, {
          code: NR.INVALID_QUERY_PARAM,
        });
      }
      minVram = parsed;
    }

    if (!validCloud) {
      return apiFail("Invalid query parameter: cloudType", 422, {
        code: NR.INVALID_QUERY_PARAM,
      });
    }
    if (!validSort) {
      return apiFail("Invalid query parameter: sort", 422, {
        code: NR.INVALID_QUERY_PARAM,
      });
    }

    const offers = await db.gpuOffer.findMany({
      where: {
        status: "ACTIVE",
        ...(cloudType === "COMMUNITY" || cloudType === "SECURE" ? { cloudType } : {}),
        ...(region ? { region } : {}),
        ...(minVram > 0 ? { vram: { gte: minVram } } : {}),
      },
      orderBy:
        sort === "vram"
          ? [{ vram: "desc" }, { listedPriceMicros: "asc" }]
          : sort === "name"
            ? [{ name: "asc" }]
            : [{ listedPriceMicros: "asc" }],
    });

    const filtered = q
      ? offers.filter((o) =>
          `${o.name} ${o.model} ${o.region} ${o.datacenter}`.toLowerCase().includes(q)
        )
      : offers;

    return apiOk({ offers: filtered });
  });
}
