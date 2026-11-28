"use client";

import { useEffect, useState, type ReactNode } from "react";
import { ArrowRight, Globe, ShieldCheck, Zap } from "lucide-react";
import { Button } from "@/components/ui/button";
import LanguageSwitcher from "@/components/i18n/language-switcher";
import { fmt } from "@/lib/i18n";
import { useI18n } from "@/components/i18n/language-provider";
import { ApiConsole, OpsTiles, type Metrics } from "./HeroTiles";
import GpuTable, { type GpuOffer } from "./GpuTable";
import { formatUsd, microsToNumber } from "@/contracts/money";

interface LandingPageProps {
  onGetStarted: () => void;
  onSignIn: () => void;
}

interface MetricsResponse {
  ok: boolean;
  data: Metrics | null;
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

const FALLBACK_METRICS: Metrics = {
  gpuModels: 18,
  totalGpus: 240,
  regions: 10,
  totalUsers: 12400,
  runningPods: 37,
  startingPrice: "500000",
};

const FALLBACK_FEED: GpuOffer[] = [
  { id: "b300", name: "B300", model: "Blackwell Ultra", vram: 288, ram: 2048, vcpus: 224, basePriceMicros: "8990000", listedPriceMicros: "8990000", cloudType: "SECURE", region: "EU-RO-1", stock: 18 },
  { id: "h200", name: "H200", model: "Hopper", vram: 141, ram: 1024, vcpus: 168, basePriceMicros: "5290000", listedPriceMicros: "5290000", cloudType: "SECURE", region: "US-GA-2", stock: 32 },
  { id: "mi300x", name: "MI300X", model: "Instinct", vram: 192, ram: 1024, vcpus: 192, basePriceMicros: "6150000", listedPriceMicros: "6150000", cloudType: "SECURE", region: "AP-KR-2", stock: 12 },
  { id: "h100", name: "H100 SXM", model: "Hopper", vram: 80, ram: 512, vcpus: 128, basePriceMicros: "4390000", listedPriceMicros: "4390000", cloudType: "COMMUNITY", region: "EU-NL-1", stock: 64 },
  { id: "a100", name: "A100 80GB", model: "Ampere", vram: 80, ram: 512, vcpus: 96, basePriceMicros: "1290000", listedPriceMicros: "1290000", cloudType: "COMMUNITY", region: "US-OR-1", stock: 90 },
  { id: "l40s", name: "L40S", model: "Ada", vram: 48, ram: 256, vcpus: 48, basePriceMicros: "1050000", listedPriceMicros: "1050000", cloudType: "COMMUNITY", region: "EU-GB-1", stock: 84 },
  { id: "rtx4090", name: "RTX 4090", model: "Ada", vram: 24, ram: 128, vcpus: 24, basePriceMicros: "890000", listedPriceMicros: "890000", cloudType: "COMMUNITY", region: "EU-RO-1", stock: 120 },
  { id: "rtx3090", name: "RTX 3090", model: "Ampere", vram: 24, ram: 64, vcpus: 16, basePriceMicros: "500000", listedPriceMicros: "500000", cloudType: "COMMUNITY", region: "TR-1", stock: 150 },
];

const REGIONS = [
  { code: "EU-RO-1", city: "Bucharest", maintenance: false },
  { code: "EU-NL-1", city: "Amsterdam", maintenance: false },
  { code: "EU-GB-1", city: "London", maintenance: false },
  { code: "EU-FR-1", city: "Paris", maintenance: false },
  { code: "TR-1", city: "Istanbul", maintenance: false },
  { code: "US-GA-2", city: "Atlanta", maintenance: false },
  { code: "US-CA-1", city: "Oakland", maintenance: false },
  { code: "US-OR-1", city: "Oregon", maintenance: false },
  { code: "US-IL-1", city: "Chicago", maintenance: true },
  { code: "AP-KR-2", city: "Seoul", maintenance: false },
];

const NODES_LIT = new Set([0, 2, 5, 7, 9, 11]);

const FLOW_STEPS = ["req", "queue", "worker 0..n", "resp"];

function Eyebrow({ children }: { children: ReactNode }) {
  return (
    <p className="flex items-center gap-2 font-mono text-[11px] uppercase tracking-[0.18em] text-muted-foreground">
      {children}
    </p>
  );
}

type TickerStatus = "up" | "flat" | "down";

const TICKER_STYLES: Record<TickerStatus, { glyph: string; className: string }> = {
  up: { glyph: "▲", className: "text-[#a8e34c]" },
  down: { glyph: "▼", className: "text-[#F0B23E]" },
  flat: { glyph: "●", className: "text-muted-foreground" },
};

function TickerRow({ offers, median }: { offers: GpuOffer[]; median: number }) {
  const { t } = useI18n();
  return (
    <div className="flex w-max items-center">
      {offers.map((offer) => {
        const price = microsToNumber(offer.listedPriceMicros);
        const status: TickerStatus =
          price > median * 1.08 ? "up" : price < median * 0.92 ? "down" : "flat";
        const style = TICKER_STYLES[status];
        return (
          <span key={offer.id} className="flex items-center gap-2 whitespace-nowrap px-5 font-mono text-xs">
            <span className="text-foreground/85">{offer.name}</span>
            <span className={style.className} aria-hidden="true">
              {style.glyph}
            </span>
            <span className={style.className}>{formatUsd(offer.listedPriceMicros)}{t.common.perHour}</span>
          </span>
        );
      })}
    </div>
  );
}

function PriceTicker({ offers }: { offers: GpuOffer[] }) {
  const { t } = useI18n();
  const [clock, setClock] = useState("--:--:-- UTC");

  useEffect(() => {
    const tick = () => setClock(`${new Date().toISOString().slice(11, 19)} UTC`);
    tick();
    const id = setInterval(tick, 1000);
    return () => clearInterval(id);
  }, []);

  const deduped: typeof offers = [];
  const seen = new Set<string>();
  for (const offer of offers) {
    if (seen.has(offer.name)) continue;
    seen.add(offer.name);
    deduped.push(offer);
  }
  const items = (deduped.length ? deduped : FALLBACK_FEED).slice(0, 12);
  const sorted = [...items].sort((a, b) => {
    const pa = BigInt(a.listedPriceMicros);
    const pb = BigInt(b.listedPriceMicros);
    return pa < pb ? -1 : pa > pb ? 1 : 0;
  });
  const mid = sorted[Math.min(sorted.length - 1, Math.floor(sorted.length / 2))];
  const median = mid ? microsToNumber(mid.listedPriceMicros) : 1;

  return (
    <div className="relative border-b border-border bg-background/95">
      <div className="overflow-hidden py-2" aria-label={t.landing.ticker.aria}>
        <div className="nx-ticker flex w-max shrink-0" aria-hidden="true">
          <TickerRow offers={items} median={median} />
          <TickerRow offers={items} median={median} />
        </div>
      </div>
      <p className="pointer-events-none absolute inset-y-0 right-0 hidden items-center gap-2 border-l border-border bg-background px-4 font-mono text-xs text-muted-foreground sm:flex">
        <span className="nx-pip inline-block size-1.5 rounded-full bg-primary" aria-hidden="true" />
        {clock}
      </p>
    </div>
  );
}

function LogoMark() {
  return (
    <svg viewBox="0 0 24 24" className="size-5" aria-hidden="true">
      <rect width="24" height="24" rx="2" fill="#a8e34c" />
      <path d="M13.8 4.5 6.8 14h4.4l-1 5.5 7-9.5h-4.4l1-5.5Z" fill="#0A0C10" />
    </svg>
  );
}

function SiteHeader({ onGetStarted, onSignIn }: Pick<LandingPageProps, "onGetStarted" | "onSignIn">) {
  const { t } = useI18n();
  const [mobileOpen, setMobileOpen] = useState(false);

  const navLinks = [
    { href: "#products", label: t.landing.nav.products },
    { href: "#pricing", label: t.landing.nav.pricing },
    { href: "#regions", label: t.landing.nav.regions },
    { href: "#enterprise", label: t.landing.nav.enterprise },
  ];

  return (
    <header className="sticky top-0 z-50 border-b border-border bg-background/80 backdrop-blur-md">
      <div className="mx-auto flex h-14 max-w-7xl items-center justify-between gap-4 px-4 sm:px-6 lg:px-8">
        <a href="#top" className="flex items-center gap-2.5" aria-label={t.landing.header.home}>
          <LogoMark />
          <span className="font-mono text-sm font-semibold tracking-[0.25em] text-foreground">NEXARA</span>
        </a>
        <nav aria-label={t.landing.header.primaryNav} className="hidden items-center gap-1 md:flex">
          {navLinks.map((link) => (
            <a
              key={link.href}
              href={link.href}
              className="px-3 py-2 font-mono text-xs uppercase tracking-[0.18em] text-muted-foreground transition-colors hover:text-foreground"
            >
              {link.label}
            </a>
          ))}
        </nav>
        <div className="hidden items-center gap-2 md:flex">
          <LanguageSwitcher />
          <Button
            variant="ghost"
            className="h-11 px-4 font-mono text-xs uppercase tracking-[0.18em]"
            onClick={onSignIn}
          >
            {t.common.signIn}
          </Button>
          <Button
            className="h-11 px-5 font-mono text-xs font-semibold uppercase tracking-[0.18em]"
            onClick={onGetStarted}
          >
            {t.common.getStarted}
          </Button>
        </div>
        <div className="flex items-center gap-2 md:hidden">
          <LanguageSwitcher />
          <Button
            variant="ghost"
            className="h-11 px-3 font-mono text-xs uppercase tracking-[0.18em]"
            onClick={onSignIn}
          >
            {t.common.signIn}
          </Button>
          <button
            type="button"
            aria-expanded={mobileOpen}
            aria-label={mobileOpen ? t.landing.header.closeMenu : t.landing.header.openMenu}
            onClick={() => setMobileOpen((open) => !open)}
            className="flex size-11 items-center justify-center rounded-md border border-border text-muted-foreground transition-colors hover:text-foreground"
          >
            <svg viewBox="0 0 24 24" className="size-5" fill="none" stroke="currentColor" strokeWidth="1.5" aria-hidden="true">
              {mobileOpen ? <path d="M6 6l12 12M18 6 6 18" /> : <path d="M4 7h16M4 12h16M4 17h16" />}
            </svg>
          </button>
        </div>
      </div>
      {mobileOpen && (
        <nav aria-label={t.landing.header.mobileNav} className="border-t border-border bg-background/95 backdrop-blur-md md:hidden">
          <div className="px-4 py-2">
            {navLinks.map((link) => (
              <a
                key={link.href}
                href={link.href}
                onClick={() => setMobileOpen(false)}
                className="flex min-h-[44px] items-center border-b border-border/60 font-mono text-xs uppercase tracking-[0.18em] text-muted-foreground"
              >
                {link.label}
              </a>
            ))}
            <Button
              className="mt-4 h-11 w-full font-semibold"
              onClick={() => {
                setMobileOpen(false);
                onGetStarted();
              }}
            >
              {t.common.getStarted}
            </Button>
          </div>
        </nav>
      )}
    </header>
  );
}

function MetricsStrip({ metrics }: { metrics: Metrics }) {
  const { t } = useI18n();
  const stats = [
    { label: t.landing.metrics.gpuModels, value: metrics.gpuModels.toLocaleString("en-US"), pip: false },
    { label: t.landing.metrics.gpusInInventory, value: metrics.totalGpus.toLocaleString("en-US"), pip: false },
    { label: t.landing.metrics.regions, value: metrics.regions.toLocaleString("en-US"), pip: false },
    { label: t.landing.metrics.developers, value: metrics.totalUsers.toLocaleString("en-US"), pip: false },
    { label: t.landing.metrics.podsRunning, value: metrics.runningPods.toLocaleString("en-US"), pip: true },
  ];

  return (
    <section aria-label={t.landing.metrics.aria} className="border-b border-border bg-surface/60">
      <div className="mx-auto flex max-w-7xl flex-col divide-y divide-border px-4 sm:flex-row sm:divide-x sm:divide-y-0 sm:px-6 lg:px-8">
        {stats.map((stat) => (
          <div key={stat.label} className="flex-1 px-2 py-5 sm:px-6">
            <p className="flex items-center gap-2 font-mono text-2xl text-foreground">
              {stat.value}
              {stat.pip && <span className="nx-pip inline-block size-1.5 rounded-full bg-primary" aria-hidden="true" />}
            </p>
            <p className="mt-1 font-mono text-[10px] uppercase tracking-[0.18em] text-muted-foreground">{stat.label}</p>
          </div>
        ))}
      </div>
    </section>
  );
}

function LifecycleVisualPod() {
  const { t } = useI18n();
  return (
    <div className="w-full max-w-[16rem] rounded-md border border-border bg-card p-3 font-mono text-[11px]">
      <div className="flex items-center justify-between">
        <span className="text-foreground">H100 SXM</span>
        <span className="text-primary">$4.39/hr</span>
      </div>
      <div className="mt-1.5 text-muted-foreground">80GB VRAM · NL-1</div>
      <div className="mt-1 text-muted-foreground">nexara/base:cuda12.4</div>
      <div className="mt-2.5 flex items-center gap-1.5">
        <span className="nx-pip inline-block size-1.5 rounded-full bg-primary" aria-hidden="true" />
        <span className="text-[10px] uppercase tracking-[0.14em] text-muted-foreground">{t.landing.lifecycle.readyToDeploy}</span>
      </div>
    </div>
  );
}

function LifecycleVisualFlow() {
  return (
    <div className="flex w-full max-w-[16rem] flex-wrap items-center gap-1.5">
      {FLOW_STEPS.map((step, i) => (
        <span key={step} className="flex items-center gap-1.5">
          <span className="rounded-sm border border-border bg-card px-2 py-1.5 font-mono text-[10px] text-muted-foreground">
            {step}
          </span>
          {i < FLOW_STEPS.length - 1 && (
            <span className="font-mono text-[10px] text-primary" aria-hidden="true">
              →
            </span>
          )}
        </span>
      ))}
    </div>
  );
}

function LifecycleVisualNodes() {
  return (
    <div className="grid w-max grid-cols-4 gap-2 rounded-md border border-border bg-card p-3" aria-hidden="true">
      {Array.from({ length: 12 }, (_, i) => (
        <span
          key={i}
          className={`size-2 rounded-full ${NODES_LIT.has(i) ? "bg-primary" : "bg-border"}`}
        />
      ))}
    </div>
  );
}

function LifecycleSection() {
  const { t } = useI18n();
  const rows = [
    {
      index: "01",
      title: t.landing.lifecycle.pods.title,
      description: t.landing.lifecycle.pods.description,
      visual: <LifecycleVisualPod />,
    },
    {
      index: "02",
      title: t.landing.lifecycle.serverless.title,
      description: t.landing.lifecycle.serverless.description,
      visual: <LifecycleVisualFlow />,
    },
    {
      index: "03",
      title: t.landing.lifecycle.clusters.title,
      description: t.landing.lifecycle.clusters.description,
      visual: <LifecycleVisualNodes />,
    },
  ];

  return (
    <section id="products" className="scroll-mt-24 border-b border-border">
      <div className="mx-auto max-w-7xl px-4 py-16 sm:px-6 lg:px-8 lg:py-24">
        <div className="grid gap-10 lg:grid-cols-12 lg:gap-12">
          <div className="lg:col-span-4">
            <div className="lg:sticky lg:top-24">
              <Eyebrow>{t.landing.lifecycle.eyebrow}</Eyebrow>
              <h2 className="mt-3 text-3xl font-semibold tracking-tight sm:text-4xl">{t.landing.lifecycle.title}</h2>
              <p className="mt-4 max-w-sm text-sm leading-relaxed text-muted-foreground">
                {t.landing.lifecycle.subtitle}
              </p>
            </div>
          </div>
          <div className="lg:col-span-8">
            {rows.map((row) => (
              <div key={row.index} className="group border-t border-border py-8">
                <div className="flex flex-col gap-5 sm:flex-row sm:items-center sm:gap-8">
                  <span className="font-mono text-4xl font-semibold leading-none text-muted-foreground/40 transition-colors group-hover:text-primary">
                    {row.index}
                  </span>
                  <div className="min-w-0 flex-1">
                    <h3 className="text-lg font-semibold tracking-tight">{row.title}</h3>
                    <p className="mt-1.5 max-w-md text-sm leading-relaxed text-muted-foreground">{row.description}</p>
                  </div>
                  <div className="shrink-0 sm:w-72">{row.visual}</div>
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>
    </section>
  );
}

function RegionsSection() {
  const { t } = useI18n();
  return (
    <section id="regions" className="scroll-mt-24 bg-surface/60">
      <div className="mx-auto max-w-7xl px-4 py-16 sm:px-6 lg:px-8 lg:py-24">
        <div className="grid gap-10 lg:grid-cols-5 lg:gap-12">
          <div className="lg:col-span-3">
            <Eyebrow>
              <Globe className="size-3.5 text-primary" aria-hidden="true" />
              {t.landing.regions.eyebrow}
            </Eyebrow>
            <h2 className="mt-3 text-3xl font-semibold tracking-tight sm:text-4xl">{t.landing.regions.title}</h2>
            <p className="mt-4 max-w-lg text-sm leading-relaxed text-muted-foreground sm:text-base">
              {t.landing.regions.subtitle}
            </p>
            <div className="mt-8 grid grid-cols-2 gap-2 sm:grid-cols-3 xl:grid-cols-5">
              {REGIONS.map((region) => (
                <div key={region.code} className="rounded-md border border-border bg-card px-3 py-2.5">
                  <div className="flex items-center justify-between font-mono text-xs text-foreground/90">
                    {region.code}
                    <span
                      className={`inline-block size-1.5 rounded-full ${region.maintenance ? "nx-pip bg-[#F0B23E]" : "bg-primary"}`}
                      aria-hidden="true"
                    />
                  </div>
                  <p className="mt-1 font-mono text-[10px] uppercase tracking-[0.14em] text-muted-foreground">
                    {region.maintenance ? <span className="text-[#F0B23E]">{t.landing.regions.maintenance}</span> : region.city}
                  </p>
                </div>
              ))}
            </div>
          </div>
          <div className="lg:col-span-2">
            <div className="rounded-md border border-border bg-card p-5">
              <p className="flex items-center gap-2 font-mono text-[11px] uppercase tracking-[0.18em] text-muted-foreground">
                <ShieldCheck className="size-4 text-primary" aria-hidden="true" />
                {t.landing.regions.securityPosture}
              </p>
              <ul className="mt-2">
                {t.landing.regions.securityRows.map((row) => (
                  <li
                    key={row}
                    className="flex items-center justify-between gap-3 border-b border-border/60 py-3 text-sm text-foreground/90 last:border-b-0"
                  >
                    <span>{row}</span>
                    <span className="font-mono text-xs text-primary" aria-hidden="true">
                      ✓
                    </span>
                  </li>
                ))}
              </ul>
              <p className="mt-3 flex items-center justify-between border-t border-border pt-3 font-mono text-[10px] uppercase tracking-[0.18em]">
                <span className="text-primary">{t.landing.regions.uptime}</span>
                <span className="text-[#F0B23E]">{t.landing.regions.lastIncident}</span>
              </p>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}

function EconomicsSection({ startingPrice }: { startingPrice: string }) {
  const { t } = useI18n();
  return (
    <section aria-label={t.landing.economics.aria} className="border-y border-border bg-surface/60">
      <div className="mx-auto max-w-7xl px-4 py-16 sm:px-6 lg:px-8 lg:py-20">
        <Eyebrow>{t.landing.economics.eyebrow}</Eyebrow>
        <div className="mt-8 grid gap-3 lg:grid-cols-12">
          <div className="rounded-md border border-border bg-card p-6 lg:col-span-4">
            <p className="font-mono text-4xl font-semibold text-primary">{t.landing.economics.commission.value}</p>
            <p className="mt-1.5 font-mono text-[10px] uppercase tracking-[0.18em] text-muted-foreground">
              {t.landing.economics.commission.label}
            </p>
            <p className="mt-4 text-sm leading-relaxed text-muted-foreground">
              {t.landing.economics.commission.description}
            </p>
          </div>
          <div className="rounded-md border border-border bg-card p-6 lg:col-span-3">
            <p className="font-mono text-3xl font-semibold leading-none text-foreground sm:text-4xl">{t.landing.economics.perSecond.value}</p>
            <p className="mt-1.5 font-mono text-[10px] uppercase tracking-[0.18em] text-muted-foreground">{t.landing.economics.perSecond.label}</p>
            <p className="mt-4 text-sm leading-relaxed text-muted-foreground">
              {t.landing.economics.perSecond.description}
            </p>
          </div>
          <div className="rounded-md border border-border bg-card p-6 lg:col-span-5">
            <p className="font-mono text-4xl font-semibold text-foreground">{formatUsd(startingPrice)}{t.common.perHour}</p>
            <p className="mt-1.5 font-mono text-[10px] uppercase tracking-[0.18em] text-muted-foreground">{t.landing.economics.floorPrice.label}</p>
            <p className="mt-4 text-sm leading-relaxed text-muted-foreground">
              {t.landing.economics.floorPrice.description}
            </p>
          </div>
        </div>
      </div>
    </section>
  );
}

function FinalCta({ onGetStarted }: { onGetStarted: () => void }) {
  const { t } = useI18n();
  return (
    <section className="relative overflow-hidden border-y border-border nx-grid-bg">
      <div className="mx-auto max-w-4xl px-4 py-20 text-center sm:px-6 lg:py-28">
        <h2 className="text-[clamp(2.25rem,5vw,3.75rem)] font-semibold leading-[1.05] tracking-tight">
          {t.landing.cta.title}
        </h2>
        <Button size="lg" className="mt-8 h-11 px-8 font-semibold" onClick={onGetStarted}>
          <Zap className="size-4" aria-hidden="true" />
          {t.common.getStarted}
        </Button>
        <p className="mt-5 font-mono text-[10px] uppercase tracking-[0.18em] text-muted-foreground">
          {t.landing.cta.note}
        </p>
      </div>
    </section>
  );
}

function SiteFooter() {
  const { t } = useI18n();
  const columns = [
    {
      title: t.landing.footer.product.title,
      links: [
        { label: t.landing.footer.product.links[0], href: "#products" },
        { label: t.landing.footer.product.links[1], href: "#products" },
        { label: t.landing.footer.product.links[2], href: "#products" },
        { label: t.landing.footer.product.links[3], href: "#pricing" },
      ],
    },
    {
      title: t.landing.footer.company.title,
      links: [
        { label: t.landing.footer.company.links[0], href: "#" },
        { label: t.landing.footer.company.links[1], href: "#enterprise" },
        { label: t.landing.footer.company.links[2], href: "#" },
        { label: t.landing.footer.company.links[3], href: "#pricing" },
      ],
    },
    {
      title: t.landing.footer.resources.title,
      links: [
        { label: t.landing.footer.resources.links[0], href: "#" },
        { label: t.landing.footer.resources.links[1], href: "#" },
        { label: t.landing.footer.resources.links[2], href: "#regions" },
        { label: t.landing.footer.resources.links[3], href: "#" },
      ],
    },
    {
      title: t.landing.footer.legal.title,
      links: [
        { label: t.landing.footer.legal.links[0], href: "#" },
        { label: t.landing.footer.legal.links[1], href: "#" },
        { label: t.landing.footer.legal.links[2], href: "#" },
        { label: t.landing.footer.legal.links[3], href: "#" },
      ],
    },
  ];

  return (
    <footer className="mt-auto border-t border-border bg-surface/60">
      <div className="mx-auto max-w-7xl px-4 py-12 sm:px-6 lg:px-8">
        <div className="grid grid-cols-2 gap-8 md:grid-cols-4">
          {columns.map((column) => (
            <nav key={column.title} aria-label={column.title}>
              <p className="font-mono text-[11px] uppercase tracking-[0.18em] text-foreground/80">{column.title}</p>
              <ul className="mt-4 space-y-2.5">
                {column.links.map((link) => (
                  <li key={link.label}>
                    <a
                      href={link.href}
                      className="font-mono text-xs text-muted-foreground transition-colors hover:text-foreground"
                    >
                      {link.label}
                    </a>
                  </li>
                ))}
              </ul>
            </nav>
          ))}
        </div>
        <div className="mt-10 flex flex-col gap-3 border-t border-border/60 pt-6 font-mono text-[10px] uppercase tracking-[0.18em] text-muted-foreground sm:flex-row sm:items-center sm:justify-between">
          <p>{t.landing.footer.copyright}</p>
          <p className="flex items-center gap-2">
            <span className="nx-pip inline-block size-1.5 rounded-full bg-primary" aria-hidden="true" />
            {t.landing.footer.status}
          </p>
          <p>AP-KR-2 10ms · EU-RO-1 6ms</p>
        </div>
      </div>
    </footer>
  );
}

export default function LandingPage({ onGetStarted, onSignIn }: LandingPageProps) {
  const { t } = useI18n();
  const [metrics, setMetrics] = useState<Metrics | null>(null);
  const [feedOffers, setFeedOffers] = useState<GpuOffer[]>([]);

  useEffect(() => {
    const ac = new AbortController();
    getJson<MetricsResponse>("/api/metrics", ac.signal)
      .then((res) => {
        if (ac.signal.aborted || !res.data) return;
        setMetrics(res.data);
      })
      .catch(() => {
        if (ac.signal.aborted) return;
      });
    getJson<GpusResponse>("/api/gpus?sort=price", ac.signal)
      .then((res) => {
        if (ac.signal.aborted) return;
        setFeedOffers(res.data?.offers ?? []);
      })
      .catch(() => {
        if (ac.signal.aborted) return;
      });
    return () => ac.abort();
  }, []);

  const resolvedMetrics = metrics ?? FALLBACK_METRICS;
  const startingPrice =
    resolvedMetrics.startingPrice && resolvedMetrics.startingPrice !== "0"
      ? resolvedMetrics.startingPrice
      : FALLBACK_METRICS.startingPrice;

  return (
    <div id="top" className="flex min-h-screen flex-col bg-background text-foreground">
      <SiteHeader onGetStarted={onGetStarted} onSignIn={onSignIn} />
      <PriceTicker offers={feedOffers} />

      <main className="flex-1">
        <section className="relative overflow-hidden border-b border-border nx-grid-bg">
          <div aria-hidden="true" className="pointer-events-none absolute inset-0 z-10">
            <div className="nx-scan absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-[#a8e34c]/60 to-transparent" />
          </div>
          <div className="relative mx-auto max-w-7xl px-4 py-16 sm:px-6 sm:py-24 lg:px-8 lg:py-28">
            <div className="grid gap-12 lg:grid-cols-12 lg:gap-10">
              <div className="lg:col-span-7">
                <Eyebrow>{t.landing.hero.eyebrow}</Eyebrow>
                <h1 className="mt-5 text-[clamp(2.75rem,6vw,5.5rem)] font-semibold leading-[0.95] tracking-tight">
                  {t.landing.hero.title1}
                  <span className="text-primary">{t.landing.hero.titleAccent}</span>
                  {t.landing.hero.title2}
                </h1>
                <p className="mt-6 max-w-xl text-base leading-relaxed text-muted-foreground sm:text-lg">
                  {t.landing.hero.subtitle}
                </p>
                <div className="mt-8 flex flex-col gap-3 sm:flex-row sm:items-center">
                  <Button size="lg" className="h-11 px-6 font-semibold" onClick={onGetStarted}>
                    {t.landing.hero.deployGpu}
                  </Button>
                  <Button variant="ghost" asChild className="h-11 border border-border bg-background/60 px-6">
                    <a href="#pricing">
                      {t.landing.hero.viewPricing}
                      <ArrowRight className="size-4 text-primary" aria-hidden="true" />
                    </a>
                  </Button>
                </div>
                <p className="mt-8 flex flex-wrap items-center gap-x-3 gap-y-2 font-mono text-[11px] uppercase tracking-[0.18em] text-muted-foreground">
                  <span>{fmt(t.landing.hero.startingAt, { price: formatUsd(startingPrice) })}</span>
                  <span className="text-primary" aria-hidden="true">
                    ·
                  </span>
                  <span>{t.landing.hero.noEgressFees}</span>
                  <span className="text-primary" aria-hidden="true">
                    ·
                  </span>
                  <span>{t.landing.hero.perSecondBilling}</span>
                </p>
              </div>
              <div className="hidden lg:col-span-5 lg:flex lg:flex-col lg:gap-3">
                <OpsTiles metrics={resolvedMetrics} offers={feedOffers} />
                <ApiConsole />
              </div>
            </div>
          </div>
        </section>

        <MetricsStrip metrics={resolvedMetrics} />
        <GpuTable onDeploy={onGetStarted} />
        <LifecycleSection />
        <RegionsSection />
        <EconomicsSection startingPrice={startingPrice} />

        <section id="enterprise" className="scroll-mt-24">
          <div className="mx-auto max-w-2xl px-4 py-16 text-center sm:px-6 lg:py-24">
            <p className="font-mono text-[11px] uppercase tracking-[0.18em] text-muted-foreground">
              {t.landing.enterprise.eyebrow}
            </p>
            <h2 className="mt-3 text-3xl font-semibold tracking-tight sm:text-4xl">
              {t.landing.enterprise.title}
            </h2>
            <p className="mt-4 text-sm leading-relaxed text-muted-foreground sm:text-base">
              {t.landing.enterprise.subtitle}
            </p>
            <Button variant="ghost" asChild className="mt-8 h-11 border border-border bg-background/60 px-6">
              <a href="mailto:sales@nexara.io">{t.landing.enterprise.contactSales}</a>
            </Button>
          </div>
        </section>

        <FinalCta onGetStarted={onGetStarted} />
      </main>

      <SiteFooter />
    </div>
  );
}
