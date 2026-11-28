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
import { apiFetch, priceLabel, statusDot, type GpuOffer } from "@/lib/client";
import { toast } from "@/hooks/use-toast";

interface MarketplaceProps {
  balance: number;
  onDeployed: () => void;
}

const imageOptions = [
  { value: "nexara/base:cuda12.4", label: "base:cuda12.4 — PyTorch 2.6, CUDA 12.4" },
  { value: "nexara/llm:vllm0.8", label: "llm:vllm0.8 — vLLM inference stack" },
  { value: "nexara/train:torch24", label: "train:torch24 — distributed training kit" },
  { value: "nexara/sd:comfyui", label: "sd:comfyui — ComfyUI image pipeline" },
];

export default function Marketplace({ balance, onDeployed }: MarketplaceProps) {
  const [offers, setOffers] = useState<GpuOffer[]>([]);
  const [loading, setLoading] = useState(true);
  const [cloudType, setCloudType] = useState<string>("ALL");
  const [region, setRegion] = useState<string>("ALL");
  const [vramFilter, setVramFilter] = useState<string>("ALL");
  const [sort, setSort] = useState<string>("price");
  const [query, setQuery] = useState("");
  const [selected, setSelected] = useState<GpuOffer | null>(null);
  const [podName, setPodName] = useState("");
  const [image, setImage] = useState(imageOptions[0].value);
  const [diskGb, setDiskGb] = useState(20);
  const [deploying, setDeploying] = useState(false);
  const abortRef = useRef<AbortController | null>(null);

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
      toast({ title: "Pod name required", description: "Give your pod a name before deploying.", variant: "destructive" });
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
        title: "Pod deployed",
        description: `${selected.name} @ ${selected.region} is provisioning now.`,
      });
      setSelected(null);
      setPodName("");
      onDeployed();
    } else {
      toast({ title: "Deployment failed", description: res.error, variant: "destructive" });
    }
  }

  const estimatedHour = selected?.pricePerHour ?? 0;

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <p className="font-mono text-[11px] uppercase tracking-[0.18em] text-muted-foreground">
            {"// GPU Marketplace"}
          </p>
          <h2 className="text-xl font-semibold tracking-tight mt-1">Rent compute</h2>
        </div>
        <div className="font-mono text-xs text-muted-foreground">
          BALANCE <span className="text-[#a8e34c] font-semibold">${balance.toFixed(2)}</span>
        </div>
      </div>

      <div className="flex flex-wrap gap-2 items-center">
        <Input
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Search H100, 4090, region..."
          className="h-9 w-full sm:w-56 font-mono text-xs"
          aria-label="Search GPU offers"
        />
        <div className="flex rounded-md border border-border overflow-hidden" role="group" aria-label="Cloud type filter">
          {["ALL", "COMMUNITY", "SECURE"].map((ct) => (
            <button
              key={ct}
              onClick={() => setCloudType(ct)}
              className={`px-3 h-9 font-mono text-[11px] uppercase tracking-wider transition-colors ${
                cloudType === ct ? "bg-primary text-primary-foreground" : "text-muted-foreground hover:text-foreground hover:bg-muted"
              }`}
            >
              {ct === "ALL" ? "All" : ct === "COMMUNITY" ? "Community" : "Secure"}
            </button>
          ))}
        </div>
        <Select value={region} onValueChange={setRegion}>
          <SelectTrigger className="h-9 w-[150px] font-mono text-xs" aria-label="Region filter">
            <SelectValue placeholder="Region" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="ALL">All regions</SelectItem>
            {regions.map((r) => (
              <SelectItem key={r} value={r}>{r}</SelectItem>
            ))}
          </SelectContent>
        </Select>
        <Select value={vramFilter} onValueChange={setVramFilter}>
          <SelectTrigger className="h-9 w-[130px] font-mono text-xs" aria-label="Minimum VRAM filter">
            <SelectValue placeholder="VRAM" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="ALL">Any VRAM</SelectItem>
            <SelectItem value="24">24GB+</SelectItem>
            <SelectItem value="48">48GB+</SelectItem>
            <SelectItem value="80">80GB+</SelectItem>
            <SelectItem value="94">94GB+</SelectItem>
            <SelectItem value="141">141GB+</SelectItem>
          </SelectContent>
        </Select>
        <Select value={sort} onValueChange={setSort}>
          <SelectTrigger className="h-9 w-[150px] font-mono text-xs" aria-label="Sort order">
            <SelectValue placeholder="Sort" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="price">Price: low first</SelectItem>
            <SelectItem value="vram">VRAM: high first</SelectItem>
            <SelectItem value="name">Name A-Z</SelectItem>
          </SelectContent>
        </Select>
      </div>

      <div className="rounded-md border border-border bg-card max-h-[560px] overflow-y-auto nx-scroll">
        <Table>
          <TableHeader className="sticky top-0 bg-card z-10">
            <TableRow className="hover:bg-transparent border-border">
              <TableHead className="font-mono text-[10px] uppercase tracking-wider">GPU</TableHead>
              <TableHead className="font-mono text-[10px] uppercase tracking-wider">VRAM</TableHead>
              <TableHead className="font-mono text-[10px] uppercase tracking-wider hidden md:table-cell">RAM / vCPU</TableHead>
              <TableHead className="font-mono text-[10px] uppercase tracking-wider">Cloud</TableHead>
              <TableHead className="font-mono text-[10px] uppercase tracking-wider hidden sm:table-cell">Region</TableHead>
              <TableHead className="font-mono text-[10px] uppercase tracking-wider text-right">Stock</TableHead>
              <TableHead className="font-mono text-[10px] uppercase tracking-wider text-right">$ / hr</TableHead>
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
                        {o.cloudType === "SECURE" ? "SECURE" : "COMMUNITY"}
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
                      {priceLabel(o.pricePerHour)}
                    </TableCell>
                    <TableCell className="text-right">
                      <Button
                        size="sm"
                        variant="outline"
                        className="h-8 font-mono text-[11px] hover:border-[#a8e34c] hover:text-[#a8e34c]"
                        onClick={() => setSelected(o)}
                        disabled={o.stock < 1}
                      >
                        {o.stock < 1 ? "Full" : "Deploy"}
                      </Button>
                    </TableCell>
                  </TableRow>
                ))}
            {!loading && !offers.length && (
              <TableRow className="border-border">
                <TableCell colSpan={8} className="py-10 text-center font-mono text-xs text-muted-foreground">
                  No offers match these filters.
                </TableCell>
              </TableRow>
            )}
          </TableBody>
        </Table>
      </div>

      <p className="font-mono text-[10px] text-muted-foreground">
        PRICES UPDATE LIVE FROM MARKETPLACE SELLERS · PLATFORM COMMISSION (20%) ALREADY INCLUDED IN LISTED PRICE
      </p>

      <Dialog open={!!selected} onOpenChange={(open) => !open && setSelected(null)}>
        <DialogContent className="bg-card border-border sm:max-w-md">
          <DialogHeader>
            <DialogTitle className="font-semibold tracking-tight">
              Deploy {selected?.name}
            </DialogTitle>
            <DialogDescription className="font-mono text-xs">
              {selected ? `${selected.model} · ${selected.vram}GB VRAM · ${selected.region} · ${selected.cloudType}` : ""}
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-3 py-1">
            <div className="space-y-1.5">
              <Label htmlFor="pod-name" className="font-mono text-[11px] uppercase tracking-wider text-muted-foreground">
                Pod name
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
                Container image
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
                Container disk (GB)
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
                <span className="text-muted-foreground">RATE</span>
                <span className="text-[#a8e34c] font-semibold">${estimatedHour.toFixed(2)}/hr</span>
              </div>
              <div className="flex justify-between">
                <span className="text-muted-foreground">PER SECOND</span>
                <span>${(estimatedHour / 3600).toFixed(5)}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-muted-foreground">EST. 24H</span>
                <span>${(estimatedHour * 24).toFixed(2)}</span>
              </div>
            </div>
          </div>
          <DialogFooter>
            <Button variant="ghost" onClick={() => setSelected(null)} className="font-mono text-xs">
              Cancel
            </Button>
            <Button
              onClick={handleDeploy}
              disabled={deploying}
              className="font-mono text-xs bg-primary text-primary-foreground hover:bg-primary/90"
            >
              {deploying ? "Provisioning..." : "Deploy pod"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
