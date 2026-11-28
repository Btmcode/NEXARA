"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";
import { apiFetch, money, priceLabel, microsToUsd, statusDot, type GpuOffer } from "@/lib/client";
import { formatUsd } from "@/contracts/money";
import { useI18n } from "@/components/i18n/language-provider";
import { fmt, labelFor } from "@/lib/i18n";
import { toast } from "@/hooks/use-toast";

interface MarketplaceProps {
  balance: string;
  onDeployed: () => void;
}

const IMAGE_VALUES = ["nexara/base:cuda12.4", "nexara/llm:vllm0.8", "nexara/train:torch24", "nexara/sd:comfyui"] as const;

export default function Marketplace({ balance, onDeployed }: MarketplaceProps) {
  const { t, tError } = useI18n();
  const [offers, setOffers] = useState<GpuOffer[]>([]);
  const [loading, setLoading] = useState(true);
  const [cloudType, setCloudType] = useState<string>("ALL");
  const [region, setRegion] = useState<string>("ALL");
  const [vramFilter, setVramFilter] = useState<string>("ALL");
  const [sort, setSort] = useState<string>("price");
  const [query, setQuery] = useState("");
  const [selected, setSelected] = useState<GpuOffer | null>(null);
  const [podName, setPodName] = useState("");
  const [image, setImage] = useState<string>(IMAGE_VALUES[0]);
  const [diskGb, setDiskGb] = useState(20);
  const [deploying, setDeploying] = useState(false);
  const abortRef = useRef<AbortController | null>(null);

  const imageOptions = [
    { value: IMAGE_VALUES[0], label: t.console.marketplace.images.base },
    { value: IMAGE_VALUES[1], label: t.console.marketplace.images.llm },
    { value: IMAGE_VALUES[2], label: t.console.marketplace.images.train },
    { value: IMAGE_VALUES[3], label: t.console.marketplace.images.sd },
  ];

  const loadOffers = useCallback(async () => {
    abortRef.current?.abort();
    const ctrl = new AbortController();
    abortRef.current = ctrl;
    setLoading(true);
    const params = new URLSearchParams({ sort });
    if (cloudType !== "ALL") params.set("cloudType", cloudType);
    if (region !== "ALL") params.set("region", region);
    if (vramFilter !== "ALL") params.set("minVram", vramFilter);
    if (query.trim()) params.set("q", query.trim());
    const res = await apiFetch<{ offers: GpuOffer[] }>(`/api/gpus?${params.toString()}`, {
      signal: ctrl.signal,
    });
    if (res.ok && res.data) {
      setOffers(res.data.offers);
    }
    setLoading(false);
  }, [cloudType, region, vramFilter, sort, query]);

  useEffect(() => {
    const t = setTimeout(loadOffers, query ? 300 : 0);
    return () => clearTimeout(t);
  }, [loadOffers, query]);

  const regions = Array.from(new Set(offers.map((o) => o.region))).sort();

  async function handleDeploy() {
    if (!selected) return;
    if (!podName.trim()) {
      toast({ title: t.console.marketplace.toasts.nameRequired, description: t.console.marketplace.toasts.nameRequiredDesc, variant: "destructive" });
      return;
    }
    setDeploying(true);
    const res = await apiFetch<{ pod: { id: string; name: string } }>("/api/pods", {
      method: "POST",
      body: JSON.stringify({
        gpuOfferId: selected.id,
        name: podName.trim(),
        image,
        containerDiskGb: diskGb,
        volumeDiskGb: 0,
      }),
    });
    setDeploying(false);
    if (res.ok) {
      toast({
        title: t.console.marketplace.toasts.deployed,
        description: fmt(t.console.marketplace.toasts.deployedDesc, { name: selected.name, region: selected.region }),
      });
      setSelected(null);
      setPodName("");
      onDeployed();
    } else {
      toast({ title: t.console.marketplace.toasts.deployFailed, description: res.error ? tError(res.error) : undefined, variant: "destructive" });
    }
  }

  const estimatedHour = selected?.listedPriceMicros ?? "0";

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <p className="font-mono text-[11px] uppercase tracking-[0.18em] text-muted-foreground">
            {t.console.marketplace.eyebrow}
          </p>
          <h2 className="text-xl font-semibold tracking-tight mt-1">{t.console.marketplace.title}</h2>
        </div>
        <div className="font-mono text-xs text-muted-foreground">
          {t.console.marketplace.balance} <span className="text-[#a8e34c] font-semibold">{money(balance)}</span>
        </div>
      </div>

      <div className="flex flex-wrap gap-2 items-center">
        <Input
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder={t.console.marketplace.searchPlaceholder}
          className="h-9 w-full sm:w-56 font-mono text-xs"
          aria-label={t.console.marketplace.searchAria}
        />
        <div className="flex rounded-md border border-border overflow-hidden" role="group" aria-label={t.console.marketplace.cloudFilterAria}>
          {["ALL", "COMMUNITY", "SECURE"].map((ct) => (
            <button
              key={ct}
              onClick={() => setCloudType(ct)}
              className={`px-3 h-9 font-mono text-[11px] uppercase tracking-wider transition-colors ${
                cloudType === ct ? "bg-primary text-primary-foreground" : "text-muted-foreground hover:text-foreground hover:bg-muted"
              }`}
            >
              {ct === "ALL" ? t.common.cloud.ALL : labelFor(t.common.cloud, ct)}
            </button>
          ))}
        </div>
        <Select value={region} onValueChange={setRegion}>
          <SelectTrigger className="h-9 w-[150px] font-mono text-xs" aria-label={t.console.marketplace.regionAria}>
            <SelectValue placeholder={t.console.marketplace.headers.region} />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="ALL">{t.console.marketplace.allRegions}</SelectItem>
            {regions.map((r) => (
              <SelectItem key={r} value={r}>{r}</SelectItem>
            ))}
          </SelectContent>
        </Select>
        <Select value={vramFilter} onValueChange={setVramFilter}>
          <SelectTrigger className="h-9 w-[130px] font-mono text-xs" aria-label={t.console.marketplace.vramAria}>
            <SelectValue placeholder="VRAM" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="ALL">{t.console.marketplace.anyVram}</SelectItem>
            <SelectItem value="24">24GB+</SelectItem>
            <SelectItem value="48">48GB+</SelectItem>
            <SelectItem value="80">80GB+</SelectItem>
            <SelectItem value="94">94GB+</SelectItem>
            <SelectItem value="141">141GB+</SelectItem>
          </SelectContent>
        </Select>
        <Select value={sort} onValueChange={setSort}>
          <SelectTrigger className="h-9 w-[150px] font-mono text-xs" aria-label={t.console.marketplace.sortAria}>
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="price">{t.console.marketplace.sortPrice}</SelectItem>
            <SelectItem value="vram">{t.console.marketplace.sortVram}</SelectItem>
            <SelectItem value="name">{t.console.marketplace.sortName}</SelectItem>
          </SelectContent>
        </Select>
      </div>

      <div className="rounded-md border border-border bg-card max-h-[560px] overflow-y-auto nx-scroll">
        <Table>
          <TableHeader className="sticky top-0 bg-card z-10">
            <TableRow className="hover:bg-transparent border-border">
              <TableHead className="font-mono text-[10px] uppercase tracking-wider">{t.console.marketplace.headers.gpu}</TableHead>
              <TableHead className="font-mono text-[10px] uppercase tracking-wider">{t.console.marketplace.headers.vram}</TableHead>
              <TableHead className="font-mono text-[10px] uppercase tracking-wider hidden md:table-cell">{t.console.marketplace.headers.ramVcpu}</TableHead>
              <TableHead className="font-mono text-[10px] uppercase tracking-wider">{t.console.marketplace.headers.cloud}</TableHead>
              <TableHead className="font-mono text-[10px] uppercase tracking-wider hidden sm:table-cell">{t.console.marketplace.headers.region}</TableHead>
              <TableHead className="font-mono text-[10px] uppercase tracking-wider text-right">{t.console.marketplace.headers.stock}</TableHead>
              <TableHead className="font-mono text-[10px] uppercase tracking-wider text-right">{t.console.marketplace.headers.price}</TableHead>
              <TableHead className="w-[90px]" />
            </TableRow>
          </TableHeader>
          <TableBody>
            {loading && !offers.length
              ? Array.from({ length: 8 }).map((_, i) => (
                  <TableRow key={`sk-${i}`} className="border-border">
                    <TableCell colSpan={8} className="py-3">
                      <div className="h-4 w-full rounded nx-shimmer" />
                    </TableCell>
                  </TableRow>
                ))
              : offers.map((o) => (
                  <TableRow key={o.id} className="border-border hover:bg-muted/40">
                    <TableCell>
                      <div className="font-medium text-sm">{o.name}</div>
                      <div className="font-mono text-[10px] text-muted-foreground">{o.model}</div>
                    </TableCell>
                    <TableCell className="font-mono text-sm">{o.vram}GB</TableCell>
                    <TableCell className="font-mono text-xs text-muted-foreground hidden md:table-cell">
                      {o.ram}GB · {o.vcpus}v
                    </TableCell>
                    <TableCell>
                      <Badge
                        variant="outline"
                        className={`font-mono text-[10px] ${
                          o.cloudType === "SECURE"
                            ? "border-[#61d9a8]/40 text-[#61d9a8]"
                            : "border-border text-muted-foreground"
                        }`}
                      >
                        {labelFor(t.common.cloud, o.cloudType)}
                      </Badge>
                    </TableCell>
                    <TableCell className="font-mono text-xs hidden sm:table-cell">{o.region}</TableCell>
                    <TableCell className="text-right font-mono text-xs">
                      <span className="inline-flex items-center gap-1.5">
                        <span className={`h-1.5 w-1.5 rounded-full ${statusDot(o.status)} nx-pip`} />
                        {o.stock}
                      </span>
                    </TableCell>
                    <TableCell className="text-right font-mono text-sm font-semibold text-[#a8e34c]">
                      {priceLabel(o.listedPriceMicros)}
                    </TableCell>
                    <TableCell className="text-right">
                      <Button
                        size="sm"
                        variant="outline"
                        className="h-8 font-mono text-[11px] hover:border-[#a8e34c] hover:text-[#a8e34c]"
                        onClick={() => setSelected(o)}
                        disabled={o.stock < 1}
                      >
                        {o.stock < 1 ? t.console.marketplace.full : t.common.deploy}
                      </Button>
                    </TableCell>
                  </TableRow>
                ))}
            {!loading && !offers.length && (
              <TableRow className="border-border">
                <TableCell colSpan={8} className="py-10 text-center font-mono text-xs text-muted-foreground">
                  {t.console.marketplace.noMatch}
                </TableCell>
              </TableRow>
            )}
          </TableBody>
        </Table>
      </div>

      <p className="font-mono text-[10px] text-muted-foreground">
        {t.console.marketplace.footnote}
      </p>

      <Dialog open={!!selected} onOpenChange={(open) => !open && setSelected(null)}>
        <DialogContent className="bg-card border-border sm:max-w-md">
          <DialogHeader>
            <DialogTitle className="font-semibold tracking-tight">
              {fmt(t.console.marketplace.deployTitle, { name: selected?.name ?? "" })}
            </DialogTitle>
            <DialogDescription className="font-mono text-xs">
              {selected ? `${selected.model} · ${selected.vram}GB VRAM · ${selected.region} · ${labelFor(t.common.cloud, selected.cloudType)}` : ""}
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-3 py-1">
            <div className="space-y-1.5">
              <Label htmlFor="pod-name" className="font-mono text-[11px] uppercase tracking-wider text-muted-foreground">
                {t.console.marketplace.podName}
              </Label>
              <Input
                id="pod-name"
                value={podName}
                onChange={(e) => setPodName(e.target.value)}
                placeholder="my-training-job"
                className="h-9 font-mono text-sm"
                maxLength={64}
              />
            </div>
            <div className="space-y-1.5">
              <Label className="font-mono text-[11px] uppercase tracking-wider text-muted-foreground">
                {t.console.marketplace.imageLabel}
              </Label>
              <Select value={image} onValueChange={setImage}>
                <SelectTrigger className="h-9 font-mono text-xs">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {imageOptions.map((opt) => (
                    <SelectItem key={opt.value} value={opt.value}>{opt.label}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="disk-gb" className="font-mono text-[11px] uppercase tracking-wider text-muted-foreground">
                {t.console.marketplace.diskLabel}
              </Label>
              <Input
                id="disk-gb"
                type="number"
                min={5}
                max={200}
                value={diskGb}
                onChange={(e) => setDiskGb(Math.max(5, Math.min(200, Number(e.target.value) || 20)))}
                className="h-9 font-mono text-sm"
              />
            </div>
            <div className="rounded-md border border-border bg-muted/40 p-3 font-mono text-[11px] space-y-1">
              <div className="flex justify-between">
                <span className="text-muted-foreground">{t.console.marketplace.rate}</span>
                <span className="text-[#a8e34c] font-semibold">{priceLabel(estimatedHour)}{t.common.perHour}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-muted-foreground">{t.console.marketplace.perSecond}</span>
                <span>${(microsToUsd(estimatedHour) / 3600).toFixed(5)}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-muted-foreground">{t.console.marketplace.est24h}</span>
                <span>{formatUsd(BigInt(estimatedHour) * 24n)}</span>
              </div>
            </div>
          </div>
          <DialogFooter>
            <Button variant="ghost" onClick={() => setSelected(null)} className="font-mono text-xs">
              {t.common.cancel}
            </Button>
            <Button
              onClick={handleDeploy}
              disabled={deploying}
              className="font-mono text-xs bg-primary text-primary-foreground hover:bg-primary/90"
            >
              {deploying ? t.console.marketplace.provisioning : t.console.marketplace.deployPod}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
