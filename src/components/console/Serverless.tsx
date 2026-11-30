"use client";

import { useCallback, useEffect, useState, type ReactNode } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Badge } from "@/components/ui/badge";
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
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { Plus, Zap, History, Trash2 } from "lucide-react";
import {
  apiFetch,
  money,
  priceLabel,
  dateLabel,
  type GpuOffer,
  type ServerlessEndpoint,
  type ServerlessRequest,
} from "@/lib/client";
import { useI18n } from "@/components/i18n/language-provider";
import { fmt, labelFor } from "@/lib/i18n";
import { toast } from "@/hooks/use-toast";

interface ServerlessProps {
  onChanged: () => void;
  onAddCredit: () => void;
}

const WORKER_MIN_OPTIONS = [0, 1, 2, 3];
const WORKER_MAX_OPTIONS = [1, 2, 3, 4, 5, 6];
const IDLE_TIMEOUT_OPTIONS = [5, 10, 30, 60, 120, 300];

function endpointBadgeClass(status: string): string {
  switch (status) {
    case "ACTIVE":
      return "border-[#a8e34c]/40 text-[#a8e34c]";
    case "PAUSED":
      return "border-[#f0b23e]/40 text-[#f0b23e]";
    default:
      return "border-border text-muted-foreground";
  }
}

function requestChipClass(status: string): string {
  switch (status) {
    case "QUEUED":
      return "border-[#f0b23e]/40 text-[#f0b23e]";
    case "RUNNING":
      return "border-[#a8e34c]/40 text-[#a8e34c]";
    case "DONE":
      return "border-[#61d9a8]/40 text-[#61d9a8]";
    case "FAILED":
      return "border-[#e46a6a]/40 text-[#e46a6a]";
    default:
      return "border-border text-muted-foreground";
  }
}

function durationLabelMs(ms: number): string {
  return `${(ms / 1000).toFixed(1)}s`;
}

function Tile({ label, value, accent }: { label: string; value: string; accent?: boolean }) {
  return (
    <div className="rounded-md border border-border bg-card p-4">
      <p className="font-mono text-[10px] uppercase tracking-wider text-muted-foreground">{label}</p>
      <p className={`font-mono text-2xl mt-2 ${accent ? "text-[#a8e34c]" : ""}`}>{value}</p>
    </div>
  );
}

function MetaRow({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="flex items-center justify-between gap-2 min-w-0">
      <span className="font-mono text-[10px] uppercase tracking-wider text-muted-foreground shrink-0">
        {label}
      </span>
      <span className="font-mono text-xs truncate text-right">{children}</span>
    </div>
  );
}

export default function Serverless({ onChanged, onAddCredit }: ServerlessProps) {
  const { t, tError } = useI18n();
  const s = t.console.serverless;
  const [endpoints, setEndpoints] = useState<ServerlessEndpoint[]>([]);
  const [offers, setOffers] = useState<GpuOffer[]>([]);
  const [loading, setLoading] = useState(true);
  const [createOpen, setCreateOpen] = useState(false);
  const [gpuId, setGpuId] = useState("");
  const [name, setName] = useState("");
  const [image, setImage] = useState("");
  const [workersMin, setWorkersMin] = useState("0");
  const [workersMax, setWorkersMax] = useState("1");
  const [idleTimeout, setIdleTimeout] = useState("10");
  const [creating, setCreating] = useState(false);
  const [submitTarget, setSubmitTarget] = useState<ServerlessEndpoint | null>(null);
  const [inputJson, setInputJson] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [terminateTarget, setTerminateTarget] = useState<ServerlessEndpoint | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [expanded, setExpanded] = useState<string[]>([]);
  const [history, setHistory] = useState<Record<string, ServerlessRequest[]>>({});

  const load = useCallback(async () => {
    const res = await apiFetch<{ endpoints: ServerlessEndpoint[] }>("/api/serverless");
    if (res.ok && res.data) setEndpoints(res.data.endpoints);
    setLoading(false);
  }, []);

  useEffect(() => {
    load();
    const interval = setInterval(load, 5000);
    return () => clearInterval(interval);
  }, [load]);

  // GPU offers for the create dialog are fetched once
  useEffect(() => {
    apiFetch<{ offers: GpuOffer[] }>("/api/gpus?sort=price").then((res) => {
      if (res.ok && res.data) setOffers(res.data.offers);
    });
  }, []);

  const loadHistory = useCallback(async (id: string) => {
    const res = await apiFetch<{ requests: ServerlessRequest[] }>(`/api/serverless/${id}/requests`);
    if (res.ok && res.data) {
      setHistory((prev) => ({ ...prev, [id]: res.data ? res.data.requests : [] }));
    }
  }, []);

  useEffect(() => {
    if (!expanded.length) return;
    const fetchAll = () => {
      for (const id of expanded) loadHistory(id);
    };
    fetchAll();
    const interval = setInterval(fetchAll, 5000);
    return () => clearInterval(interval);
  }, [expanded, loadHistory]);

  function toggleHistory(id: string) {
    const isExpanded = expanded.includes(id);
    setExpanded(isExpanded ? expanded.filter((x) => x !== id) : [...expanded, id]);
    if (!isExpanded) loadHistory(id);
  }

  async function handleCreate() {
    if (!name.trim()) {
      toast({
        title: s.createDialog.toasts.nameRequired,
        description: s.createDialog.toasts.nameRequiredDesc,
        variant: "destructive",
      });
      return;
    }
    if (!gpuId) {
      toast({ title: s.createDialog.toasts.failed, variant: "destructive" });
      return;
    }
    setCreating(true);
    const res = await apiFetch<{ endpoint: { id: string; name: string } }>("/api/serverless", {
      method: "POST",
      body: JSON.stringify({
        gpuOfferId: gpuId,
        name: name.trim(),
        workersMin: Number(workersMin),
        workersMax: Number(workersMax),
        idleTimeout: Number(idleTimeout),
        ...(image.trim() ? { image: image.trim() } : {}),
      }),
    });
    setCreating(false);
    if (res.ok && res.data) {
      toast({
        title: s.createDialog.toasts.created,
        description: fmt(s.createDialog.toasts.createdDesc, { name: res.data.endpoint.name }),
      });
      setCreateOpen(false);
      setName("");
      setImage("");
      setWorkersMin("0");
      setWorkersMax("1");
      setIdleTimeout("10");
      await load();
      onChanged();
    } else {
      toast({
        title: s.createDialog.toasts.failed,
        description: res.error ? tError(res.error) : undefined,
        variant: "destructive",
      });
    }
  }

  async function handleSubmit() {
    if (!submitTarget) return;
    const raw = inputJson.trim();
    if (raw) {
      try {
        JSON.parse(raw);
      } catch {
        toast({
          title: s.submit.invalidJson,
          description: s.submit.invalidJsonDesc,
          variant: "destructive",
        });
        return;
      }
    }
    setSubmitting(true);
    const res = await apiFetch<{ requestId: string }>(
      `/api/serverless/${submitTarget.id}/requests`,
      {
        method: "POST",
        body: JSON.stringify(raw ? { input: raw } : {}),
      }
    );
    setSubmitting(false);
    if (res.ok) {
      toast({
        title: s.submit.queued,
        description: fmt(s.submit.queuedDesc, { name: submitTarget.name }),
      });
      setSubmitTarget(null);
      setInputJson("");
      await load();
      onChanged();
    } else {
      toast({
        title: s.submit.failed,
        description: res.error ? tError(res.error) : undefined,
        variant: "destructive",
      });
    }
  }

  async function handleTerminate(ep: ServerlessEndpoint) {
    setBusyId(ep.id);
    const res = await apiFetch(`/api/serverless/${ep.id}`, { method: "DELETE" });
    setBusyId(null);
    if (res.ok) {
      toast({
        title: s.terminate.toasts.terminated,
        description: fmt(s.terminate.toasts.terminatedDesc, { name: ep.name }),
      });
      setTerminateTarget(null);
      await load();
      onChanged();
    } else {
      toast({
        title: s.terminate.toasts.failed,
        description: res.error ? tError(res.error) : undefined,
        variant: "destructive",
      });
    }
  }

  const activeCount = endpoints.filter((e) => e.status === "ACTIVE").length;
  const runningTotal = endpoints.reduce((acc, e) => acc + e.runningCount, 0);
  const pendingTotal = endpoints.reduce((acc, e) => acc + e.pendingCount, 0);
  const totalSpend = endpoints.reduce(
    (acc, e) => acc + BigInt(e.accruedCostMicros || "0"),
    0n
  );
  const selectedOffer = offers.find((o) => o.id === gpuId) ?? null;

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <p className="font-mono text-[11px] uppercase tracking-[0.18em] text-muted-foreground">
            {s.eyebrow}
          </p>
          <h2 className="text-xl font-semibold tracking-tight mt-1">{s.title}</h2>
        </div>
        <Button
          onClick={() => setCreateOpen(true)}
          className="h-9 font-mono text-xs bg-primary text-primary-foreground hover:bg-primary/90"
        >
          <Plus className="h-3.5 w-3.5" aria-hidden="true" />
          {s.create}
        </Button>
      </div>

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <Tile label={s.tiles.activeEndpoints} value={String(activeCount)} />
        <Tile label={s.tiles.runningRequests} value={String(runningTotal)} accent={runningTotal > 0} />
        <Tile label={s.tiles.totalSpend} value={money(totalSpend.toString(), 4)} />
        <Tile label={s.tiles.pendingRequests} value={String(pendingTotal)} />
      </div>

      {loading && !endpoints.length ? (
        <div className="space-y-3">
          {Array.from({ length: 2 }).map((_, i) => (
            <div key={`sk-${i}`} className="rounded-md border border-border bg-card p-4">
              <div className="h-4 w-1/3 rounded nx-shimmer" />
              <div className="h-3 w-2/3 rounded nx-shimmer mt-3" />
            </div>
          ))}
        </div>
      ) : !endpoints.length ? (
        <div className="rounded-md border border-border bg-card py-12 text-center">
          <p className="font-mono text-xs text-muted-foreground">{s.empty}</p>
        </div>
      ) : (
        <div className="space-y-3">
          {endpoints.map((e) => {
            const isExpanded = expanded.includes(e.id);
            const requests = history[e.id] ?? [];
            return (
              <div key={e.id} className="rounded-md border border-border bg-card p-4 space-y-3">
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <p className="text-sm font-semibold truncate">{e.name}</p>
                    <p className="font-mono text-[10px] text-muted-foreground truncate mt-0.5">
                      {s.card.image}: {e.image}
                    </p>
                  </div>
                  <span className="inline-flex items-center gap-1.5 shrink-0">
                    <span
                      className={`h-1.5 w-1.5 rounded-full ${
                        e.status === "ACTIVE"
                          ? "bg-[#a8e34c] nx-pip"
                          : e.status === "PAUSED"
                            ? "bg-[#f0b23e]"
                            : "bg-[#6b7280]"
                      }`}
                    />
                    <Badge variant="outline" className={`font-mono text-[10px] ${endpointBadgeClass(e.status)}`}>
                      {labelFor(s.status, e.status)}
                    </Badge>
                  </span>
                </div>

                <div className="grid sm:grid-cols-2 gap-x-6 gap-y-1.5">
                  <MetaRow label={s.card.gpu}>
                    {e.gpu.name} · {e.gpu.vram}GB · {e.gpu.cloudType}
                  </MetaRow>
                  <MetaRow label={s.card.region}>{e.gpu.region}</MetaRow>
                  <MetaRow label={s.card.workers}>
                    {e.workersMin}&ndash;{e.workersMax}
                  </MetaRow>
                  <MetaRow label={s.card.rate}>
                    <span className="text-[#a8e34c]">
                      {priceLabel(e.listedPriceMicros)}
                      {t.common.perHour}
                    </span>
                  </MetaRow>
                  <MetaRow label={s.card.idleRate}>{e.idleTimeout}s</MetaRow>
                  <MetaRow label={s.card.requests}>
                    {e.totalRequests}
                    {e.pendingCount > 0 ? ` · ${e.pendingCount} Q` : ""}
                    {e.runningCount > 0 ? ` · ${e.runningCount} R` : ""}
                  </MetaRow>
                  <MetaRow label={s.card.spend}>
                    <span className="font-semibold">{money(e.accruedCostMicros, 4)}</span>
                  </MetaRow>
                </div>

                {e.status === "PAUSED" && (
                  <div className="flex items-center justify-between gap-2 rounded-md border border-[#f0b23e]/30 bg-[#f0b23e]/[0.06] px-3 py-2">
                    <p className="font-mono text-[11px] text-[#f0b23e]">{s.card.pausedHint}</p>
                    <button
                      onClick={onAddCredit}
                      className="font-mono text-[10px] text-[#f0b23e] hover:text-foreground underline underline-offset-2 shrink-0"
                    >
                      {s.card.addCredit}
                    </button>
                  </div>
                )}

                <div className="flex flex-wrap gap-1.5">
                  <Button
                    size="sm"
                    variant="outline"
                    className="h-8 font-mono text-[11px] hover:border-[#a8e34c] hover:text-[#a8e34c]"
                    onClick={() => {
                      setInputJson("");
                      setSubmitTarget(e);
                    }}
                    disabled={e.status !== "ACTIVE" || busyId === e.id}
                  >
                    <Zap className="h-3 w-3" aria-hidden="true" />
                    {s.submit.action}
                  </Button>
                  <Button
                    size="sm"
                    variant="outline"
                    className="h-8 font-mono text-[11px]"
                    onClick={() => toggleHistory(e.id)}
                    aria-expanded={isExpanded}
                  >
                    <History className="h-3 w-3" aria-hidden="true" />
                    {s.history.action}
                  </Button>
                  <Button
                    size="sm"
                    variant="outline"
                    className="h-8 font-mono text-[11px] hover:border-[#e46a6a] hover:text-[#e46a6a]"
                    onClick={() => setTerminateTarget(e)}
                    disabled={busyId === e.id}
                  >
                    <Trash2 className="h-3 w-3" aria-hidden="true" />
                    {s.terminate.action}
                  </Button>
                </div>

                {isExpanded && (
                  <div className="rounded-md border border-border bg-muted/40 p-2">
                    <p className="font-mono text-[10px] uppercase tracking-wider text-muted-foreground px-1 pb-2">
                      {s.history.title}
                    </p>
                    {!requests.length ? (
                      <p className="font-mono text-[11px] text-muted-foreground py-4 text-center">
                        {s.history.empty}
                      </p>
                    ) : (
                      <div className="space-y-1 max-h-48 overflow-y-auto nx-scroll">
                        {requests.map((r) => (
                          <div
                            key={r.id}
                            className="flex items-center justify-between gap-2 rounded border border-border bg-card px-2.5 py-1.5"
                          >
                            <div className="flex items-center gap-2 min-w-0">
                              <Badge
                                variant="outline"
                                className={`font-mono text-[9px] shrink-0 ${requestChipClass(r.status)}`}
                              >
                                {labelFor(s.status, r.status)}
                              </Badge>
                              <span className="font-mono text-[10px] text-muted-foreground shrink-0">
                                {dateLabel(r.queuedAt)}
                              </span>
                              {r.status !== "QUEUED" && r.executionMs > 0 && (
                                <span className="font-mono text-[10px] text-muted-foreground shrink-0">
                                  {s.history.duration} {durationLabelMs(r.executionMs + r.coldStartMs)}
                                </span>
                              )}
                              {r.coldStartMs > 0 && r.status !== "QUEUED" && (
                                <span className="font-mono text-[9px] uppercase border border-[#f0b23e]/40 text-[#f0b23e] rounded px-1 shrink-0">
                                  {s.history.coldStart}
                                </span>
                              )}
                              {r.status === "FAILED" && r.errorMessage && (
                                <span className="font-mono text-[10px] text-[#e46a6a] truncate">
                                  {r.errorMessage}
                                </span>
                              )}
                            </div>
                            <span className="font-mono text-[11px] shrink-0">
                              {r.billed ? (
                                <span className="text-[#f0b23e]">{money(r.grossMicros, 4)}</span>
                              ) : (
                                <span className="text-muted-foreground">&mdash;</span>
                              )}
                            </span>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}

      <Dialog open={createOpen} onOpenChange={setCreateOpen}>
        <DialogContent className="bg-card border-border sm:max-w-md">
          <DialogHeader>
            <DialogTitle className="font-semibold tracking-tight">{s.createDialog.title}</DialogTitle>
            <DialogDescription className="font-mono text-xs">{s.createDialog.description}</DialogDescription>
          </DialogHeader>
          <div className="space-y-3 py-1">
            <div className="space-y-1.5">
              <Label className="font-mono text-[11px] uppercase tracking-wider text-muted-foreground">
                {s.createDialog.gpu}
              </Label>
              <Select value={gpuId} onValueChange={setGpuId}>
                <SelectTrigger className="h-9 font-mono text-xs" aria-label={s.createDialog.gpuAria}>
                  <SelectValue placeholder={s.createDialog.gpu} />
                </SelectTrigger>
                <SelectContent className="max-h-72">
                  {offers.map((o) => (
                    <SelectItem key={o.id} value={o.id} className="font-mono text-xs">
                      {o.name} · {priceLabel(o.listedPriceMicros)}
                      {t.common.perHour}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="sl-name" className="font-mono text-[11px] uppercase tracking-wider text-muted-foreground">
                {s.createDialog.name}
              </Label>
              <Input
                id="sl-name"
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder={s.createDialog.namePlaceholder}
                className="h-9 font-mono text-sm"
                maxLength={48}
              />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <Label className="font-mono text-[11px] uppercase tracking-wider text-muted-foreground">
                  {s.createDialog.workersMin}
                </Label>
                <Select value={workersMin} onValueChange={setWorkersMin}>
                  <SelectTrigger className="h-9 font-mono text-xs" aria-label={s.createDialog.workersMin}>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {WORKER_MIN_OPTIONS.map((n) => (
                      <SelectItem key={n} value={String(n)} className="font-mono text-xs">
                        {n}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-1.5">
                <Label className="font-mono text-[11px] uppercase tracking-wider text-muted-foreground">
                  {s.createDialog.workersMax}
                </Label>
                <Select value={workersMax} onValueChange={setWorkersMax}>
                  <SelectTrigger className="h-9 font-mono text-xs" aria-label={s.createDialog.workersMax}>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {WORKER_MAX_OPTIONS.map((n) => (
                      <SelectItem key={n} value={String(n)} className="font-mono text-xs">
                        {n}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            </div>
            <div className="space-y-1.5">
              <Label className="font-mono text-[11px] uppercase tracking-wider text-muted-foreground">
                {s.createDialog.idleTimeout}
              </Label>
              <Select value={idleTimeout} onValueChange={setIdleTimeout}>
                <SelectTrigger className="h-9 font-mono text-xs" aria-label={s.createDialog.idleTimeout}>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {IDLE_TIMEOUT_OPTIONS.map((n) => (
                    <SelectItem key={n} value={String(n)} className="font-mono text-xs">
                      {fmt(s.createDialog.idleSeconds, { n })}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="sl-image" className="font-mono text-[11px] uppercase tracking-wider text-muted-foreground">
                {s.createDialog.image}
              </Label>
              <Input
                id="sl-image"
                value={image}
                onChange={(e) => setImage(e.target.value)}
                placeholder={s.createDialog.imagePlaceholder}
                className="h-9 font-mono text-xs"
                maxLength={120}
              />
            </div>
            {selectedOffer && (
              <div className="rounded-md border border-border bg-muted/40 p-3 font-mono text-[11px] space-y-1">
                <div className="flex justify-between">
                  <span className="text-muted-foreground">{s.createDialog.rate}</span>
                  <span className="text-[#a8e34c] font-semibold">
                    {priceLabel(selectedOffer.listedPriceMicros)}
                    {t.common.perHour}
                  </span>
                </div>
                <p className="text-[9px] uppercase tracking-wider text-muted-foreground">
                  {s.createDialog.idleHint}
                </p>
              </div>
            )}
          </div>
          <DialogFooter>
            <Button variant="ghost" onClick={() => setCreateOpen(false)} className="font-mono text-xs">
              {t.common.cancel}
            </Button>
            <Button
              onClick={handleCreate}
              disabled={creating}
              className="font-mono text-xs bg-primary text-primary-foreground hover:bg-primary/90"
            >
              {creating ? s.createDialog.creating : s.createDialog.createCta}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog open={!!submitTarget} onOpenChange={(open) => !open && setSubmitTarget(null)}>
        <DialogContent className="bg-card border-border sm:max-w-md">
          <DialogHeader>
            <DialogTitle className="font-semibold tracking-tight">{s.submit.title}</DialogTitle>
            <DialogDescription className="font-mono text-xs">
              {submitTarget
                ? `${submitTarget.name} · ${submitTarget.gpu.name} · ${submitTarget.gpu.region}`
                : ""}
            </DialogDescription>
          </DialogHeader>
          <p className="font-mono text-[11px] text-muted-foreground -mt-1">{s.submit.description}</p>
          <div className="space-y-1.5">
            <Label htmlFor="sl-input" className="font-mono text-[11px] uppercase tracking-wider text-muted-foreground">
              {s.submit.inputLabel}
            </Label>
            <Textarea
              id="sl-input"
              value={inputJson}
              onChange={(e) => setInputJson(e.target.value)}
              placeholder={s.submit.inputPlaceholder}
              rows={4}
              maxLength={8000}
              className="font-mono text-xs"
            />
          </div>
          <DialogFooter>
            <Button variant="ghost" onClick={() => setSubmitTarget(null)} className="font-mono text-xs">
              {t.common.cancel}
            </Button>
            <Button
              onClick={handleSubmit}
              disabled={submitting}
              className="font-mono text-xs bg-primary text-primary-foreground hover:bg-primary/90"
            >
              {submitting ? s.submit.sending : s.submit.send}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <AlertDialog open={!!terminateTarget} onOpenChange={(open) => !open && setTerminateTarget(null)}>
        <AlertDialogContent className="bg-card border-border">
          <AlertDialogHeader>
            <AlertDialogTitle className="tracking-tight">
              {fmt(s.terminate.title, { name: terminateTarget?.name ?? "" })}
            </AlertDialogTitle>
            <AlertDialogDescription className="text-sm text-muted-foreground">
              {s.terminate.description}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel className="font-mono text-xs">{t.common.cancel}</AlertDialogCancel>
            <AlertDialogAction
              className="bg-[#e46a6a] text-white hover:bg-[#e46a6a]/90 font-mono text-xs"
              onClick={() => terminateTarget && handleTerminate(terminateTarget)}
            >
              {s.terminate.action}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
