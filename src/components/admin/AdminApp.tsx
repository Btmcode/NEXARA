"use client";

import { useCallback, useEffect, useState } from "react";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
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
import { apiFetch, dateLabel, money, priceLabel, signedMoney, microsSign, microsToUsd, statusDot, type AdminStats, type GpuOffer, type SessionUser, type Transaction } from "@/lib/client";
import LanguageSwitcher from "@/components/i18n/language-switcher";
import { useI18n } from "@/components/i18n/language-provider";
import { fmt, labelFor } from "@/lib/i18n";
import AdminDashboard, { AdminUsers, AdminSecurity } from "./AdminDashboard";
import { toast } from "@/hooks/use-toast";

interface AdminAppProps {
  user: SessionUser;
  onLogout: () => void;
  onExit: () => void;
}

type Tab = "dashboard" | "users" | "inventory" | "transactions" | "security" | "settings";

export default function AdminApp({ user, onLogout, onExit }: AdminAppProps) {
  const { t } = useI18n();
  const [tab, setTab] = useState<Tab>("dashboard");
  const [stats, setStats] = useState<AdminStats | null>(null);
  const [mobileNavOpen, setMobileNavOpen] = useState(false);

  const nav = [
    { id: "dashboard" as Tab, label: t.admin.nav.dashboard, hint: "01" },
    { id: "users" as Tab, label: t.admin.nav.users, hint: "02" },
    { id: "inventory" as Tab, label: t.admin.nav.inventory, hint: "03" },
    { id: "transactions" as Tab, label: t.admin.nav.transactions, hint: "04" },
    { id: "security" as Tab, label: t.admin.nav.security, hint: "05" },
    { id: "settings" as Tab, label: t.admin.nav.settings, hint: "06" },
  ];

  const reloadStats = useCallback(async () => {
    const res = await apiFetch<AdminStats>("/api/admin/stats");
    if (res.ok && res.data) setStats(res.data);
  }, []);

  useEffect(() => {
    const t = setTimeout(reloadStats, 0);
    return () => clearTimeout(t);
  }, [reloadStats]);

  return (
    <div className="min-h-screen flex flex-col">
      <header className="sticky top-0 z-40 border-b border-border bg-background/90 backdrop-blur">
        <div className="flex h-14 items-center justify-between px-4 lg:px-6">
          <div className="flex items-center gap-3">
            <button
              className="lg:hidden h-9 w-9 inline-flex items-center justify-center rounded-md border border-border"
              onClick={() => setMobileNavOpen((v) => !v)}
              aria-label={t.admin.topbar.toggleNav}
            >
              <svg width="16" height="16" viewBox="0 0 16 16" fill="none" aria-hidden="true">
                <path d="M2 4h12M2 8h12M2 12h12" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" />
              </svg>
            </button>
            <span className="font-mono text-sm font-semibold tracking-[0.22em]">NEXARA</span>
            <span className="font-mono text-[10px] text-[#a8e34c] tracking-wider border border-[#a8e34c]/40 rounded px-1.5 py-0.5">
              {t.admin.topbar.badge}
            </span>
          </div>
          <div className="flex items-center gap-3">
            <span className="hidden sm:block font-mono text-xs text-muted-foreground">{user.email}</span>
            <LanguageSwitcher />
            <Button variant="outline" size="sm" onClick={onExit} className="h-9 font-mono text-xs">
              {t.admin.topbar.exitPanel}
            </Button>
            <Button
              variant="outline"
              size="sm"
              onClick={onLogout}
              className="h-9 font-mono text-xs hover:border-[#e46a6a] hover:text-[#e46a6a]"
            >
              {t.common.signOut}
            </Button>
          </div>
        </div>
      </header>

      <div className="flex flex-1">
        <aside
          className={`${
            mobileNavOpen ? "block" : "hidden"
          } fixed inset-y-14 left-0 z-30 w-56 border-r border-border bg-background p-4 lg:static lg:block lg:inset-auto lg:w-56 lg:shrink-0`}
        >
          <nav className="space-y-1" aria-label={t.admin.topbar.navAria}>
            {nav.map((item) => (
              <button
                key={item.id}
                onClick={() => {
                  setTab(item.id);
                  setMobileNavOpen(false);
                }}
                className={`w-full flex items-center justify-between rounded-md px-3 h-10 text-sm transition-colors ${
                  tab === item.id
                    ? "bg-muted text-foreground border border-border"
                    : "text-muted-foreground hover:text-foreground hover:bg-muted/50"
                }`}
                aria-current={tab === item.id ? "page" : undefined}
              >
                <span className="font-medium">{item.label}</span>
                <span className="font-mono text-[10px] text-muted-foreground">{item.hint}</span>
              </button>
            ))}
          </nav>
          <div className="mt-6 rounded-md border border-border bg-card p-3 font-mono text-[10px] text-muted-foreground space-y-1.5">
            <p className="uppercase tracking-wider">{t.admin.sidebar.live}</p>
            <p className="flex justify-between">
              <span>{t.admin.sidebar.runningPods}</span>
              <span className="text-foreground">{stats?.pods.running ?? "—"}</span>
            </p>
            <p className="flex justify-between">
              <span>{t.admin.sidebar.users}</span>
              <span>{stats?.users.total ?? "—"}</span>
            </p>
            <p className="flex justify-between">
              <span>{t.admin.sidebar.commission}</span>
              <span className="text-[#a8e34c]">{stats ? `${(stats.revenue.commissionRate * 100).toFixed(0)}%` : "—"}</span>
            </p>
          </div>
        </aside>

        <main className="flex-1 min-w-0 p-4 lg:p-6">
          {tab === "dashboard" && <AdminDashboard stats={stats} reload={reloadStats} />}
          {tab === "users" && <AdminUsers />}
          {tab === "inventory" && <AdminInventory />}
          {tab === "transactions" && <AdminTransactions />}
          {tab === "security" && <AdminSecurity />}
          {tab === "settings" && <AdminSettings />}
        </main>
      </div>

      <footer className="mt-auto border-t border-border">
        <div className="flex flex-wrap items-center justify-between gap-2 px-4 lg:px-6 h-11 font-mono text-[10px] text-muted-foreground">
          <span>{t.admin.footer.copyright}</span>
          <span className="inline-flex items-center gap-1.5">
            <span className="h-1.5 w-1.5 rounded-full bg-[#a8e34c] nx-pip" />
            {t.admin.footer.sessionActive}
          </span>
        </div>
      </footer>
    </div>
  );
}

function AdminInventory() {
  const { t, tError } = useI18n();
  const [offers, setOffers] = useState<GpuOffer[]>([]);
  const [loading, setLoading] = useState(true);
  const [editing, setEditing] = useState<GpuOffer | null>(null);
  const [price, setPrice] = useState("");
  const [status, setStatus] = useState("ACTIVE");
  const [createOpen, setCreateOpen] = useState(false);
  const [saving, setSaving] = useState(false);

  const [form, setForm] = useState({
    name: "",
    model: "",
    vram: "24",
    ram: "64",
    vcpus: "8",
    pricePerHour: "1.00",
    cloudType: "COMMUNITY",
    region: "EU-RO-1",
    datacenter: "RO-1-1",
    provider: "Nexara Infrastructure",
    stock: "10",
    bandwidthGbps: "2.5",
  });

  const load = useCallback(async () => {
    setLoading(true);
    const res = await apiFetch<{ offers: GpuOffer[] }>("/api/admin/gpus");
    if (res.ok && res.data) setOffers(res.data.offers);
    setLoading(false);
  }, []);

  useEffect(() => {
    const t = setTimeout(load, 0);
    return () => clearTimeout(t);
  }, [load]);

  function openEdit(o: GpuOffer) {
    setEditing(o);
    setPrice(microsToUsd(o.listedPriceMicros).toFixed(2));
    setStatus(o.status);
  }

  async function saveEdit() {
    if (!editing) return;
    setSaving(true);
    const res = await apiFetch(`/api/admin/gpus/${editing.id}`, {
      method: "PATCH",
      body: JSON.stringify({
        pricePerHour: Number(price),
        status,
        ...(status === "ACTIVE" && editing.stock === 0 ? { stock: 2 } : {}),
      }),
    });
    setSaving(false);
    if (res.ok) {
      toast({ title: t.admin.inventory.toasts.updated, description: fmt(t.admin.inventory.toasts.updatedDesc, { name: editing.name, price }) });
      setEditing(null);
      load();
    } else {
      toast({ title: t.admin.inventory.toasts.updateFailed, description: res.error ? tError(res.error) : undefined, variant: "destructive" });
    }
  }

  async function createOffer() {
    setSaving(true);
    const res = await apiFetch("/api/admin/gpus", {
      method: "POST",
      body: JSON.stringify({
        name: form.name,
        model: form.model,
        vram: Number(form.vram),
        ram: Number(form.ram),
        vcpus: Number(form.vcpus),
        pricePerHour: Number(form.pricePerHour),
        cloudType: form.cloudType,
        region: form.region,
        datacenter: form.datacenter,
        provider: form.provider,
        stock: Number(form.stock),
        bandwidthGbps: Number(form.bandwidthGbps),
      }),
    });
    setSaving(false);
    if (res.ok) {
      toast({ title: t.admin.inventory.toasts.created, description: fmt(t.admin.inventory.toasts.createdDesc, { name: form.name }) });
      setCreateOpen(false);
      load();
    } else {
      toast({ title: t.admin.inventory.toasts.createFailed, description: res.error ? tError(res.error) : undefined, variant: "destructive" });
    }
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <p className="font-mono text-[11px] uppercase tracking-[0.18em] text-muted-foreground">{t.admin.eyebrow}</p>
          <h2 className="text-xl font-semibold tracking-tight mt-1">{t.admin.inventory.title}</h2>
        </div>
        <Button
          onClick={() => setCreateOpen(true)}
          className="h-9 font-mono text-xs bg-primary text-primary-foreground hover:bg-primary/90"
        >
          {t.admin.inventory.newOffer}
        </Button>
      </div>

      <div className="rounded-md border border-border bg-card max-h-[560px] overflow-y-auto nx-scroll">
        <Table>
          <TableHeader className="sticky top-0 bg-card z-10">
            <TableRow className="hover:bg-transparent border-border">
              <TableHead className="font-mono text-[10px] uppercase tracking-wider">{t.admin.inventory.headers.gpu}</TableHead>
              <TableHead className="font-mono text-[10px] uppercase tracking-wider hidden md:table-cell">{t.admin.inventory.headers.cloud}</TableHead>
              <TableHead className="font-mono text-[10px] uppercase tracking-wider">{t.admin.inventory.headers.region}</TableHead>
              <TableHead className="font-mono text-[10px] uppercase tracking-wider text-right">{t.admin.inventory.headers.stock}</TableHead>
              <TableHead className="font-mono text-[10px] uppercase tracking-wider text-right">{t.admin.inventory.headers.price}</TableHead>
              <TableHead className="font-mono text-[10px] uppercase tracking-wider">{t.admin.inventory.headers.status}</TableHead>
              <TableHead className="w-[80px] text-right" />
            </TableRow>
          </TableHeader>
          <TableBody>
            {loading && !offers.length ? (
              Array.from({ length: 6 }).map((_, i) => (
                <TableRow key={`sk-${i}`} className="border-border">
                  <TableCell colSpan={7} className="py-3">
                    <div className="h-4 w-full rounded nx-shimmer" />
                  </TableCell>
                </TableRow>
              ))
            ) : (
              offers.map((o) => (
                <TableRow key={o.id} className="border-border hover:bg-muted/40">
                  <TableCell>
                    <div className="font-medium text-sm">{o.name}</div>
                    <div className="font-mono text-[10px] text-muted-foreground">
                      {o.vram}GB · {o.provider}
                    </div>
                  </TableCell>
                  <TableCell className="font-mono text-[11px] text-muted-foreground hidden md:table-cell">{labelFor(t.common.cloud, o.cloudType)}</TableCell>
                  <TableCell className="font-mono text-xs">{o.region}</TableCell>
                  <TableCell className="text-right font-mono text-xs">{o.stock}</TableCell>
                  <TableCell className="text-right font-mono text-sm font-semibold text-[#a8e34c]">
                    {priceLabel(o.listedPriceMicros)}
                  </TableCell>
                  <TableCell>
                    <span className="inline-flex items-center gap-1.5 font-mono text-[11px]">
                      <span className={`h-1.5 w-1.5 rounded-full ${statusDot(o.status)}`} />
                      {labelFor(t.common.status, o.status)}
                    </span>
                  </TableCell>
                  <TableCell className="text-right">
                    <button
                      onClick={() => openEdit(o)}
                      className="h-7 px-2 rounded border border-border font-mono text-[11px] hover:border-[#a8e34c] hover:text-[#a8e34c]"
                    >
                      {t.admin.inventory.edit}
                    </button>
                  </TableCell>
                </TableRow>
              ))
            )}
          </TableBody>
        </Table>
      </div>

      <Dialog open={!!editing} onOpenChange={(open) => !open && setEditing(null)}>
        <DialogContent className="bg-card border-border sm:max-w-sm">
          <DialogHeader>
            <DialogTitle className="tracking-tight">{fmt(t.admin.inventory.editTitle, { name: editing?.name ?? "" })}</DialogTitle>
            <DialogDescription className="font-mono text-xs">
              {editing ? `${labelFor(t.common.cloud, editing.cloudType)} · ${editing.region} · ${editing.provider}` : ""}
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-3 py-1">
            <div className="space-y-1.5">
              <Label className="font-mono text-[11px] uppercase tracking-wider text-muted-foreground">{t.admin.inventory.priceLabel}</Label>
              <Input value={price} onChange={(e) => setPrice(e.target.value)} type="number" step="0.01" min="0.01" className="h-9 font-mono text-sm" />
            </div>
            <div className="space-y-1.5">
              <Label className="font-mono text-[11px] uppercase tracking-wider text-muted-foreground">{t.admin.inventory.statusLabel}</Label>
              <Select value={status} onValueChange={setStatus}>
                <SelectTrigger className="h-9 font-mono text-xs">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="ACTIVE">{t.common.status.ACTIVE}</SelectItem>
                  <SelectItem value="MAINTENANCE">{t.common.status.MAINTENANCE}</SelectItem>
                  <SelectItem value="RETIRED">{t.common.status.RETIRED}</SelectItem>
                </SelectContent>
              </Select>
            </div>
          </div>
          <DialogFooter>
            <Button variant="ghost" onClick={() => setEditing(null)} className="font-mono text-xs">{t.common.cancel}</Button>
            <Button onClick={saveEdit} disabled={saving} className="font-mono text-xs bg-primary text-primary-foreground hover:bg-primary/90">
              {saving ? t.common.saving : t.common.save}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog open={createOpen} onOpenChange={setCreateOpen}>
        <DialogContent className="bg-card border-border sm:max-w-lg">
          <DialogHeader>
            <DialogTitle className="tracking-tight">{t.admin.inventory.createTitle}</DialogTitle>
            <DialogDescription className="text-xs text-muted-foreground">
              {t.admin.inventory.createDesc}
            </DialogDescription>
          </DialogHeader>
          <div className="grid grid-cols-2 gap-3 py-1">
            {[
              { key: "name", label: t.admin.inventory.fields.name, placeholder: "H100 SXM" },
              { key: "model", label: t.admin.inventory.fields.model, placeholder: "NVIDIA H100 SXM" },
              { key: "vram", label: t.admin.inventory.fields.vram, type: "number" },
              { key: "ram", label: t.admin.inventory.fields.ram, type: "number" },
              { key: "vcpus", label: t.admin.inventory.fields.vcpus, type: "number" },
              { key: "pricePerHour", label: t.admin.inventory.fields.price, type: "number" },
              { key: "region", label: t.admin.inventory.fields.region, placeholder: "EU-RO-1" },
              { key: "datacenter", label: t.admin.inventory.fields.datacenter, placeholder: "RO-1-1" },
              { key: "provider", label: t.admin.inventory.fields.provider, placeholder: t.admin.inventory.providerPlaceholder },
              { key: "stock", label: t.admin.inventory.fields.stock, type: "number" },
            ].map((f) => (
              <div key={f.key} className="space-y-1.5">
                <Label className="font-mono text-[10px] uppercase tracking-wider text-muted-foreground">{f.label}</Label>
                <Input
                  value={form[f.key as keyof typeof form]}
                  onChange={(e) => setForm({ ...form, [f.key]: e.target.value })}
                  className="h-9 font-mono text-xs"
                  placeholder={f.placeholder}
                  type={f.type || "text"}
                />
              </div>
            ))}
            <div className="space-y-1.5">
              <Label className="font-mono text-[10px] uppercase tracking-wider text-muted-foreground">{t.admin.inventory.fields.cloudType}</Label>
              <Select value={form.cloudType} onValueChange={(v) => setForm({ ...form, cloudType: v })}>
                <SelectTrigger className="h-9 font-mono text-xs">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="COMMUNITY">{labelFor(t.common.cloud, "COMMUNITY")}</SelectItem>
                  <SelectItem value="SECURE">{labelFor(t.common.cloud, "SECURE")}</SelectItem>
                </SelectContent>
              </Select>
            </div>
          </div>
          <DialogFooter>
            <Button variant="ghost" onClick={() => setCreateOpen(false)} className="font-mono text-xs">{t.common.cancel}</Button>
            <Button onClick={createOffer} disabled={saving} className="font-mono text-xs bg-primary text-primary-foreground hover:bg-primary/90">
              {saving ? t.admin.inventory.listing : t.admin.inventory.listOffer}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}

function AdminTransactions() {
  const { t } = useI18n();
  const [txs, setTxs] = useState<Transaction[]>([]);
  const [type, setType] = useState("ALL");
  const [page, setPage] = useState(1);
  const [total, setTotal] = useState(0);
  const [totals, setTotals] = useState({ gross: "0", commission: "0", providerPayout: "0" });
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    setLoading(true);
    const params = new URLSearchParams({ page: String(page), type });
    const res = await apiFetch<{
      transactions: Transaction[];
      total: number;
      totals: typeof totals;
    }>(`/api/admin/transactions?${params.toString()}`);
    if (res.ok && res.data) {
      setTxs(res.data.transactions);
      setTotal(res.data.total);
      setTotals(res.data.totals);
    }
    setLoading(false);
  }, [type, page]);

  useEffect(() => {
    const t = setTimeout(load, 0);
    return () => clearTimeout(t);
  }, [load]);

  const pages = Math.ceil(total / 25);

  return (
    <div className="space-y-4">
      <div>
        <p className="font-mono text-[11px] uppercase tracking-[0.18em] text-muted-foreground">{t.admin.eyebrow}</p>
        <h2 className="text-xl font-semibold tracking-tight mt-1">{t.admin.transactions.title}</h2>
      </div>

      <div className="grid grid-cols-3 gap-3">
        {[
          { label: t.admin.transactions.tiles.gross, value: money(totals.gross) },
          { label: t.admin.transactions.tiles.commission, value: money(totals.commission), accent: true },
          { label: t.admin.transactions.tiles.providerShare, value: money(totals.providerPayout) },
        ].map((tile) => (
          <div key={tile.label} className="rounded-md border border-border bg-card p-3">
            <p className="font-mono text-[10px] uppercase tracking-wider text-muted-foreground">{tile.label}</p>
            <p className={`font-mono text-lg mt-1 ${tile.accent ? "text-[#a8e34c]" : ""}`}>{tile.value}</p>
          </div>
        ))}
      </div>

      <div className="flex flex-wrap gap-1.5" role="group" aria-label={t.admin.transactions.filterAria}>
        {["ALL", "DEPOSIT", "USAGE", "ADJUSTMENT"].map((txType) => (
          <button
            key={txType}
            onClick={() => {
              setType(txType);
              setPage(1);
            }}
            className={`h-7 px-2.5 rounded font-mono text-[11px] uppercase tracking-wider transition-colors ${
              type === txType
                ? "bg-primary text-primary-foreground"
                : "border border-border text-muted-foreground hover:text-foreground"
            }`}
          >
            {txType === "ALL" ? t.common.filterAll : labelFor(t.common.txType, txType === "DEPOSIT" ? "TOPUP" : txType)}
          </button>
        ))}
      </div>

      <div className="rounded-md border border-border bg-card max-h-[520px] overflow-y-auto nx-scroll">
        <Table>
          <TableHeader className="sticky top-0 bg-card z-10">
            <TableRow className="hover:bg-transparent border-border">
              <TableHead className="font-mono text-[10px] uppercase tracking-wider">{t.admin.transactions.headers.time}</TableHead>
              <TableHead className="font-mono text-[10px] uppercase tracking-wider">{t.admin.transactions.headers.user}</TableHead>
              <TableHead className="font-mono text-[10px] uppercase tracking-wider">{t.admin.transactions.headers.type}</TableHead>
              <TableHead className="font-mono text-[10px] uppercase tracking-wider hidden md:table-cell">{t.admin.transactions.headers.description}</TableHead>
              <TableHead className="font-mono text-[10px] uppercase tracking-wider text-right">{t.admin.transactions.headers.amount}</TableHead>
              <TableHead className="font-mono text-[10px] uppercase tracking-wider text-right hidden sm:table-cell">{t.admin.transactions.headers.commission}</TableHead>
              <TableHead className="font-mono text-[10px] uppercase tracking-wider text-right hidden lg:table-cell">{t.admin.transactions.headers.provider}</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {loading && !txs.length ? (
              <TableRow className="border-border">
                <TableCell colSpan={7} className="py-3">
                  <div className="h-4 w-full rounded nx-shimmer" />
                </TableCell>
              </TableRow>
            ) : (
              txs.map((tx) => (
                <TableRow key={tx.id} className="border-border hover:bg-muted/40">
                  <TableCell className="font-mono text-[11px] text-muted-foreground whitespace-nowrap">
                    {dateLabel(tx.createdAt)}
                  </TableCell>
                  <TableCell className="font-mono text-[11px]">{tx.user?.email || "—"}</TableCell>
                  <TableCell className="font-mono text-[11px]">{labelFor(t.common.txType, tx.type === "DEPOSIT" ? "TOPUP" : tx.type)}</TableCell>
                  <TableCell className="text-[11px] text-muted-foreground max-w-[220px] truncate hidden md:table-cell" title={tx.description}>
                    {tx.description}
                  </TableCell>
                  <TableCell className={`text-right font-mono text-xs ${microsSign(tx.amountMicros) > 0 ? "text-[#61d9a8]" : microsSign(tx.amountMicros) < 0 ? "text-[#f0b23e]" : ""}`}>
                    {signedMoney(tx.amountMicros, 4)}
                  </TableCell>
                  <TableCell className="text-right font-mono text-[11px] text-[#a8e34c] hidden sm:table-cell">
                    {BigInt(tx.commissionMicros || "0") > 0n ? money(tx.commissionMicros, 4) : "—"}
                  </TableCell>
                  <TableCell className="text-right font-mono text-[11px] text-muted-foreground hidden lg:table-cell">
                    {BigInt(tx.payoutMicros || "0") > 0n ? money(tx.payoutMicros, 4) : "—"}
                  </TableCell>
                </TableRow>
              ))
            )}
            {!loading && !txs.length && (
              <TableRow className="border-border">
                <TableCell colSpan={7} className="py-10 text-center font-mono text-xs text-muted-foreground">
                  {t.admin.transactions.empty}
                </TableCell>
              </TableRow>
            )}
          </TableBody>
        </Table>
      </div>
      {pages > 1 && (
        <div className="flex items-center justify-between">
          <span className="font-mono text-[10px] text-muted-foreground">{fmt(t.admin.transactions.pageInfo, { page, pages, total })}</span>
          <div className="flex gap-1.5">
            <Button size="sm" variant="outline" className="h-7 font-mono text-[11px]" onClick={() => setPage((p) => Math.max(1, p - 1))} disabled={page <= 1}>{t.common.prev}</Button>
            <Button size="sm" variant="outline" className="h-7 font-mono text-[11px]" onClick={() => setPage((p) => Math.min(pages, p + 1))} disabled={page >= pages}>{t.common.next}</Button>
          </div>
        </div>
      )}
    </div>
  );
}

function AdminSettings() {
  const { t, tError } = useI18n();
  const [settings, setSettings] = useState<Record<string, string>>({});
  const [commission, setCommission] = useState("20");
  const [minTopup, setMinTopup] = useState("5");
  const [saving, setSaving] = useState(false);

  const load = useCallback(async () => {
    const res = await apiFetch<{ settings: Record<string, string> }>("/api/admin/settings");
    if (res.ok && res.data) {
      setSettings(res.data.settings);
      // tier rates are stored as bps strings; the secure tier drives the panel
      const bps = Number(res.data.settings.commissionSecure ?? res.data.settings.commissionRate ?? "2000");
      setCommission(String(Math.round(bps / 100)));
      setMinTopup(res.data.settings.minTopup);
    }
  }, []);

  useEffect(() => {
    const t = setTimeout(load, 0);
    return () => clearTimeout(t);
  }, [load]);

  async function save() {
    setSaving(true);
    const res = await apiFetch("/api/admin/settings", {
      method: "PATCH",
      body: JSON.stringify({
        commissionRate: Number(commission) / 100,
        minTopup: Number(minTopup),
      }),
    });
    setSaving(false);
    if (res.ok) {
      toast({
        title: t.admin.settings.toasts.saved,
        description: fmt(t.admin.settings.toasts.savedDesc, { pct: commission }),
      });
      load();
    } else {
      toast({ title: t.admin.settings.toasts.saveFailed, description: res.error ? tError(res.error) : undefined, variant: "destructive" });
    }
  }

  return (
    <div className="space-y-5 max-w-xl">
      <div>
        <p className="font-mono text-[11px] uppercase tracking-[0.18em] text-muted-foreground">{t.admin.eyebrow}</p>
        <h2 className="text-xl font-semibold tracking-tight mt-1">{t.admin.settings.title}</h2>
      </div>

      <div className="rounded-md border border-[#a8e34c]/25 bg-[#a8e34c]/[0.04] p-4 space-y-3">
        <div>
          <p className="font-mono text-[10px] uppercase tracking-wider text-[#a8e34c]">{t.admin.settings.revenueModel}</p>
          <p className="text-sm text-muted-foreground mt-1">
            {t.admin.settings.revenueModelDesc}
          </p>
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="commission" className="font-mono text-[11px] uppercase tracking-wider text-muted-foreground">
            {t.admin.settings.commissionRate}
          </Label>
          <Input
            id="commission"
            type="number"
            min={0}
            max={50}
            value={commission}
            onChange={(e) => setCommission(e.target.value)}
            className="h-9 font-mono text-sm w-32"
          />
          <div className="flex gap-1.5" role="group" aria-label={t.admin.settings.presetsAria}>
            {[15, 20, 25, 30].map((v) => (
              <button
                key={v}
                onClick={() => setCommission(String(v))}
                className={`h-7 px-2.5 rounded border font-mono text-[11px] transition-colors ${
                  commission === String(v)
                    ? "border-[#a8e34c] text-[#a8e34c]"
                    : "border-border text-muted-foreground hover:text-foreground"
                }`}
              >
                {v}%
              </button>
            ))}
          </div>
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="min-topup" className="font-mono text-[11px] uppercase tracking-wider text-muted-foreground">
            {t.admin.settings.minTopup}
          </Label>
          <Input
            id="min-topup"
            type="number"
            min={1}
            value={minTopup}
            onChange={(e) => setMinTopup(e.target.value)}
            className="h-9 font-mono text-sm w-32"
          />
        </div>
        <Button
          onClick={save}
          disabled={saving}
          className="font-mono text-xs bg-primary text-primary-foreground hover:bg-primary/90"
        >
          {saving ? t.common.saving : t.admin.settings.saveSettings}
        </Button>
      </div>

      <div className="rounded-md border border-border bg-card p-4">
        <p className="font-mono text-[10px] uppercase tracking-wider text-muted-foreground mb-3">{t.admin.settings.rawConfig}</p>
        <pre className="rounded-md bg-muted/60 p-3 font-mono text-[11px] overflow-x-auto nx-scroll">
{JSON.stringify(settings, null, 2)}
        </pre>
      </div>
    </div>
  );
}
