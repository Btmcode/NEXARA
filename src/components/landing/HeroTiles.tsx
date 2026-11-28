"use client";

import type { ReactNode } from "react";
import { Terminal } from "lucide-react";
import { useI18n } from "@/components/i18n/language-provider";
import { formatUsd } from "@/contracts/money";
import type { GpuOffer } from "./GpuTable";

export interface Metrics {
  gpuModels: number;
  totalGpus: number;
  regions: number;
  totalUsers: number;
  runningPods: number;
  startingPrice: string;
}

interface SpotRow {
  name: string;
  listedPriceMicros: string;
}

const SPOT_FALLBACK: SpotRow[] = [
  { name: "B300", listedPriceMicros: "8990000" },
  { name: "H200", listedPriceMicros: "5290000" },
  { name: "RTX 4090", listedPriceMicros: "890000" },
];

const LOAD_BARS = Array.from({ length: 24 }, (_, i) =>
  Math.round(32 + Math.abs(Math.sin(i * 1.13 + 1.2)) * 56)
);

function Tile({ label, right, children }: { label: string; right?: ReactNode; children: ReactNode }) {
  return (
    <div className="rounded-md border border-border bg-card p-4">
      <div className="flex items-center justify-between">
        <p className="font-mono text-[10px] uppercase tracking-[0.18em] text-muted-foreground">{label}</p>
        {right}
      </div>
      {children}
    </div>
  );
}

function sparkPoints(seed: number): string {
  const pts: string[] = [];
  for (let i = 0; i < 9; i++) {
    const x = (i / 8) * 72;
    const y = 10 + Math.sin(seed * 3.7 + i * 0.85) * 5 - i * 0.35;
    pts.push(`${x.toFixed(1)},${Math.max(2, Math.min(18, y)).toFixed(1)}`);
  }
  return pts.join(" ");
}

function ClusterLoadTile() {
  const { t } = useI18n();
  return (
    <Tile
      label={t.landing.tiles.clusterLoad}
      right={<span className="nx-pip inline-block size-1.5 rounded-full bg-primary" aria-hidden="true" />}
    >
      <div className="mt-3 flex h-24 items-end gap-[3px]" aria-hidden="true">
        {LOAD_BARS.map((height, i) => (
          <div
            key={i}
            className="min-w-[3px] flex-1 animate-pulse bg-primary/55"
            style={{ height: `${height}%`, animationDelay: `${i * 110}ms`, animationDuration: `${1.8 + (i % 5) * 0.35}s` }}
          />
        ))}
      </div>
      <div className="mt-3 flex items-center justify-between font-mono text-[10px] uppercase tracking-[0.18em] text-muted-foreground">
        <span className="flex items-center gap-1.5">
          US-GA-2 <span className="inline-block size-1 rounded-full bg-primary" aria-hidden="true" /> 64%
        </span>
        <span className="flex items-center gap-1.5">
          EU-RO-1 <span className="inline-block size-1 rounded-full bg-primary" aria-hidden="true" /> 41%
        </span>
      </div>
    </Tile>
  );
}

function GpusOnlineTile({ metrics }: { metrics: Metrics }) {
  const { t } = useI18n();
  return (
    <Tile label={t.landing.tiles.gpusOnline}>
      <div className="mt-3 flex items-end justify-between gap-3">
        <p className="font-mono text-3xl font-semibold leading-none text-primary">
          {metrics.totalGpus.toLocaleString("en-US")}
        </p>
        <p className="flex items-center gap-1.5 font-mono text-[10px] uppercase tracking-[0.18em] text-muted-foreground">
          <span className="nx-pip inline-block size-1.5 rounded-full bg-[#61D9A8]" aria-hidden="true" />
          {t.landing.tiles.operational}
        </p>
      </div>
    </Tile>
  );
}

function SpotPriceFeedTile({ offers }: { offers: GpuOffer[] }) {
  const { t } = useI18n();
  const unique = new Map<string, string>();
  for (const o of offers) {
    if (!unique.has(o.name)) unique.set(o.name, o.listedPriceMicros);
  }
  const rows: SpotRow[] = unique.size
    ? [...unique.entries()]
        .sort((a, b) => {
          const pa = BigInt(a[1]);
          const pb = BigInt(b[1]);
          return pa < pb ? 1 : pa > pb ? -1 : 0;
        })
        .slice(0, 3)
        .map(([name, listedPriceMicros]) => ({ name, listedPriceMicros }))
    : SPOT_FALLBACK;

  return (
    <Tile
      label={t.landing.tiles.spotFeed}
      right={<span className="nx-pip inline-block size-1.5 rounded-full bg-primary" aria-hidden="true" />}
    >
      <div className="mt-3 space-y-2.5">
        {rows.map((row, i) => (
          <div key={`${row.name}-${i}`} className="flex items-center gap-3">
            <span className="w-24 truncate font-mono text-xs text-foreground/90">{row.name}</span>
            <svg viewBox="0 0 72 20" preserveAspectRatio="none" className="h-5 min-w-0 flex-1" aria-hidden="true">
              <polyline points={sparkPoints(i + 1)} fill="none" stroke="#a8e34c" strokeWidth="1.5" />
            </svg>
            <span className="font-mono text-xs text-primary">{formatUsd(row.listedPriceMicros)}</span>
          </div>
        ))}
      </div>
    </Tile>
  );
}

export function OpsTiles({ metrics, offers }: { metrics: Metrics; offers: GpuOffer[] }) {
  return [
    <ClusterLoadTile key="load" />,
    <GpusOnlineTile key="online" metrics={metrics} />,
    <SpotPriceFeedTile key="spot" offers={offers} />,
  ];
}

export function ApiConsole() {
  const { t } = useI18n();
  return (
    <div className="rounded-md border border-border bg-[#0D1016] p-4 font-mono text-xs">
      <div className="flex items-center justify-between border-b border-border pb-3">
        <span className="flex items-center gap-2 text-muted-foreground">
          <Terminal className="size-3.5 text-primary" aria-hidden="true" />
          {t.landing.tiles.cliTitle}
        </span>
        <span className="text-[10px] uppercase tracking-[0.18em] text-muted-foreground">bash</span>
      </div>
      <div className="space-y-2 pt-3 leading-relaxed">
        <p className="text-foreground/90">
          <span className="text-primary">$</span> nexara pods deploy --gpu h100-sxm --region eu-nl-1
        </p>
        <p className="text-muted-foreground">
          <span className="text-primary">✓</span> {t.landing.tiles.cliDeployed}
        </p>
        <p className="text-muted-foreground">
          <span className="text-primary">✓</span> {t.landing.tiles.cliEndpoint}
        </p>
        <p className="text-muted-foreground">
          <span className="text-primary">✓</span> {t.landing.tiles.cliBilled}
          <span className="ml-1 inline-block h-3.5 w-[7px] translate-y-[3px] animate-pulse bg-primary/80" aria-hidden="true" />
        </p>
      </div>
    </div>
  );
}
