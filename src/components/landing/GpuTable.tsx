"use client";

import { useEffect, useState } from "react";
import { Cpu } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useI18n } from "@/components/i18n/language-provider";
import { formatUsd } from "@/contracts/money";

export interface GpuOffer {
  id: string;
  name: string;
  model: string;
  vram: number;
  ram: number;
  vcpus: number;
  basePriceMicros: string;
  listedPriceMicros: string;
  cloudType: string;
  region: string;
  stock: number;
}

interface GpusResponse {
  ok: boolean;
  data: { offers: GpuOffer[] } | null;
}

async function getJson<T>(url: string, signal?: AbortSignal): Promise<T> {
  const res = await fetch(url, { signal });
  if (!res.ok) throw new Error(`Request failed with status ${res.status}`);
  return (await res.json()) as T;
}

const CLOUD_KEYS = ["COMMUNITY", "SECURE"] as const;

type CloudKey = (typeof CLOUD_KEYS)[number];

const SKELETON_WIDTHS = ["w-28", "w-14", "w-14", "w-14", "w-16", "w-12", "w-16", "w-24"];
const COLUMN_COUNT = 8;
const ROW_COUNT = 12;

function SkeletonRows() {
  return Array.from({ length: 8 }, (_, i) => (
    <tr key={i} className="border-b border-border/60">
      {SKELETON_WIDTHS.map((w, j) => (
        <td key={j} className="px-3 py-4">
          <div className={`nx-shimmer h-3.5 rounded-sm ${w}`} />
        </td>
      ))}
    </tr>
  ));
}

export default function GpuTable({ onDeploy }: { onDeploy: () => void }) {
  const { t } = useI18n();
  const [cloudType, setCloudType] = useState<CloudKey>("COMMUNITY");
  const [offers, setOffers] = useState<GpuOffer[]>([]);
  const [loading, setLoading] = useState(true);
  const [failed, setFailed] = useState(false);

  // Loading flips synchronously in the event handler so toggles show the
  // skeleton immediately; the effect itself only reports async results.
  function selectCloud(next: CloudKey) {
    setCloudType(next);
    setLoading(true);
    setFailed(false);
  }

  useEffect(() => {
    const ac = new AbortController();
    getJson<GpusResponse>(`/api/gpus?cloudType=${cloudType}&sort=price`, ac.signal)
      .then((res) => {
        if (ac.signal.aborted) return;
        setOffers((res.data?.offers ?? []).slice(0, ROW_COUNT));
      })
      .catch(() => {
        if (ac.signal.aborted) return;
        setFailed(true);
        setOffers([]);
      })
      .finally(() => {
        if (!ac.signal.aborted) setLoading(false);
      });
    return () => ac.abort();
  }, [cloudType]);

  const headers = [
    t.landing.pricing.headers.gpu,
    t.landing.pricing.headers.vram,
    t.landing.pricing.headers.ram,
    t.landing.pricing.headers.vcpus,
    t.landing.pricing.headers.region,
    t.landing.pricing.headers.stock,
    t.landing.pricing.headers.price,
    "",
  ];

  return (
    <section id="pricing" className="scroll-mt-24 border-b border-border">
      <div className="mx-auto max-w-7xl px-4 py-16 sm:px-6 lg:px-8 lg:py-24">
        <div className="flex flex-col gap-5 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <p className="flex items-center gap-2 font-mono text-[11px] uppercase tracking-[0.18em] text-muted-foreground">
              <Cpu className="size-3.5 text-primary" aria-hidden="true" />
              {t.landing.pricing.eyebrow}
            </p>
            <h2 className="mt-3 text-3xl font-semibold tracking-tight sm:text-4xl">{t.landing.pricing.title}</h2>
          </div>
          <div role="group" aria-label={t.landing.pricing.filterAria} className="flex overflow-hidden rounded-md border border-border">
            {CLOUD_KEYS.map((key) => (
              <button
                key={key}
                type="button"
                onClick={() => selectCloud(key)}
                aria-pressed={cloudType === key}
                className={`h-11 px-4 font-mono text-xs uppercase tracking-[0.18em] transition-colors sm:px-5 ${
                  cloudType === key
                    ? "bg-primary font-semibold text-primary-foreground"
                    : "text-muted-foreground hover:text-foreground"
                }`}
              >
                {t.common.cloud[key === "COMMUNITY" ? "COMMUNITY_CLOUD" : "SECURE_CLOUD"]}
              </button>
            ))}
          </div>
        </div>

        <div className="mt-8 overflow-x-auto nx-scroll rounded-md border border-border bg-card">
          <table className="w-full min-w-[860px] border-collapse font-mono text-sm">
            <caption className="sr-only">{t.landing.pricing.caption}</caption>
            <thead>
              <tr className="border-b border-border">
                {headers.map((header, i) => (
                  <th
                    key={i}
                    scope="col"
                    className="px-3 py-3 text-left font-mono text-[10px] font-medium uppercase tracking-[0.18em] text-muted-foreground"
                  >
                    {header}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {loading ? (
                <SkeletonRows />
              ) : offers.length === 0 ? (
                <tr>
                  <td colSpan={COLUMN_COUNT} className="px-3 py-12 text-center font-mono text-xs uppercase tracking-[0.18em] text-muted-foreground">
                    {failed ? t.landing.pricing.feedUnavailable : t.landing.pricing.noOffers}
                  </td>
                </tr>
              ) : (
                offers.map((offer) => (
                  <tr key={offer.id} className="border-b border-border/60 transition-colors last:border-b-0 hover:bg-muted/40">
                    <td className="px-3 py-3">
                      <span className="block text-foreground">{offer.name}</span>
                      <span className="block text-[10px] uppercase tracking-[0.14em] text-muted-foreground">{offer.model}</span>
                    </td>
                    <td className="px-3 py-3 text-muted-foreground">{offer.vram}GB</td>
                    <td className="px-3 py-3 text-muted-foreground">{offer.ram}GB</td>
                    <td className="px-3 py-3 text-muted-foreground">{offer.vcpus}</td>
                    <td className="px-3 py-3 text-muted-foreground">{offer.region}</td>
                    <td className="px-3 py-3 text-muted-foreground">{offer.stock}</td>
                    <td className="px-3 py-3 font-semibold text-primary">{formatUsd(offer.listedPriceMicros)}</td>
                    <td className="px-3 py-3 text-right">
                      <Button variant="outline" className="h-11 px-4 font-mono text-xs uppercase tracking-[0.14em]" onClick={onDeploy}>
                        {t.common.deploy}
                      </Button>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>

        <p className="mt-3 font-mono text-[10px] uppercase tracking-[0.18em] text-muted-foreground">
          {t.landing.pricing.footnote}
        </p>
      </div>
    </section>
  );
}
