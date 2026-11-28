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
import { apiFetch, dateLabel, money, statusDot, type AdminStats, type GpuOffer, type SessionUser, type Transaction } from "@/lib/client";
import AdminDashboard, { AdminUsers, AdminSecurity } from "./AdminDashboard";
import { toast } from "@/hooks/use-toast";

interface AdminAppProps {
  user: SessionUser;
  onLogout: () => void;
  onExit: () => void;
}

type Tab = "dashboard" | "users" | "inventory" | "transactions" | "security" | "settings";

const NAV: Array<{ id: Tab; label: string; hint: string }> = [
  { id: "dashboard", label: "Dashboard", hint: "01" },
  { id: "users", label: "Users", hint: "02" },
  { id: "inventory", label: "GPU Inventory", hint: "03" },
  { id: "transactions", label: "Transactions", hint: "04" },
  { id: "security", label: "Security Audit", hint: "05" },
  { id: "settings", label: "Platform Settings", hint: "06" },
];

export default function AdminApp({ user, onLogout, onExit }: AdminAppProps) {
  const [tab, setTab] = useState<Tab>("dashboard");
  const [stats, setStats] = useState<AdminStats | null>(null);
  const [mobileNavOpen, setMobileNavOpen] = useState(false);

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
              aria-label="Toggle navigation"
            >
              <svg width="16" height="16" viewBox="0 0 16 16" fill="none" aria-hidden="true">
                <path d="M2 4h12M2 8h12M2 12h12" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" />
              </svg>
            </button>
            <span className="font-mono text-sm font-semibold tracking-[0.22em]">NEXARA</span>
            <span className="font-mono text-[10px] text-[#a8e34c] tracking-wider border border-[#a8e34c]/40 rounded px-1.5 py-0.5">
              ADMIN
            </span>
          </div>
          <div className="flex items-center gap-3">
            <span className="hidden sm:block font-mono text-xs text-muted-foreground">{user.email}</span>
            <Button variant="outline" size="sm" onClick={onExit} className="h-9 font-mono text-xs">
              Exit panel
            </Button>
            <Button
              variant="outline"
              size="sm"
              onClick={onLogout}
              className="h-9 font-mono text-xs hover:border-[#e46a6a] hover:text-[#e46a6a]"
            >
              Sign out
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
          <nav className="space-y-1" aria-label="Admin navigation">
            {NAV.map((item) => (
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
            <p className="uppercase tracking-wider">LIVE</p>
            <p className="flex justify-between">
              <span>RUNNING PODS</span>
              <span className="text-foreground">{stats?.pods.running ?? "—"}</span>
            </p>
            <p className="flex justify-between">
              <span>USERS</span>
              <span>{stats?.users.total ?? "—"}</span>
            </p>
            <p className="flex justify-between">
              <span>COMMISSION</span>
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
          <span>© 2025 NEXARA SYSTEMS LTD. — INTERNAL OPERATIONS</span>
          <span className="inline-flex items-center gap-1.5">
            <span className="h-1.5 w-1.5 rounded-full bg-[#a8e34c] nx-pip" />
            ADMIN SESSION ACTIVE
          </span>
        </div>
      </footer>
    </div>
  );
}

function AdminInventory() {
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
    setPrice(o.pricePerHour.toFixed(2));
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
      toast({ title: "Offer updated", description: `${editing.name} re-priced to $${price}/hr.` });
      setEditing(null);
      load();
    } else {
      toast({ title: "Update failed", description: res.error, variant: "destructive" });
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
      toast({ title: "Offer created", description: `${form.name} is now listed on the marketplace.` });
      setCreateOpen(false);
      load();
    } else {
      toast({ title: "Create failed", description: res.error, variant: "destructive" });
    }
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <p className="font-mono text-[11px] uppercase tracking-[0.18em] text-muted-foreground">{"// Admin"}</p>
          <h2 className="text-xl font-semibold tracking-tight mt-1">GPU inventory</h2>
        </div>
        <Button
          onClick={() => setCreateOpen(true)}
          className="h-9 font-mono text-xs bg-primary text-primary-foreground hover:bg-primary/90"
        >
          New offer
        </Button>
      </div>

      <div className="rounded-md border border-border bg-card max-h-[560px] overflow-y-auto nx-scroll">
        <Table>
          <TableHeader className="sticky top-0 bg-card z-10">
            <TableRow className="hover:bg-transparent border-border">
              <TableHead className="font-mono text-[10px] uppercase tracking-wider">GPU</TableHead>
              <TableHead className="font-mono text-[10px] uppercase tracking-wider hidden md:table-cell">Cloud</TableHead>
              <TableHead className="font-mono text-[10px] uppercase tracking-wider">Region</TableHead>
              <TableHead className="font-mono text-[10px] uppercase tracking-wider text-right">Stock</TableHead>
              <TableHead className="font-mono text-[10px] uppercase tracking-wider text-right">$ / hr</TableHead>
              <TableHead className="font-mono text-[10px] uppercase tracking-wider">Status</TableHead>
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
                  <TableCell className="font-mono text-[11px] text-muted-foreground hidden md:table-cell">{o.cloudType}</TableCell>
                  <TableCell className="font-mono text-xs">{o.region}</TableCell>
                  <TableCell className="text-right font-mono text-xs">{o.stock}</TableCell>
                  <TableCell className="text-right font-mono text-sm font-semibold text-[#a8e34c]">
                    {money(o.pricePerHour)}
                  </TableCell>
                  <TableCell>
                    <span className="inline-flex items-center gap-1.5 font-mono text-[11px]">
                      <span className={`h-1.5 w-1.5 rounded-full ${statusDot(o.status)}`} />
                      {o.status}
                    </span>
                  </TableCell>
                  <TableCell className="text-right">
                    <button
                      onClick={() => openEdit(o)}
                      className="h-7 px-2 rounded border border-border font-mono text-[11px] hover:border-[#a8e34c] hover:text-[#a8e34c]"
                    >
                      Edit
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
            <DialogTitle className="tracking-tight">Edit {editing?.name}</DialogTitle>
            <DialogDescription className="font-mono text-xs">
              {editing ? `${editing.cloudType} · ${editing.region} · ${editing.provider}` : ""}
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-3 py-1">
            <div className="space-y-1.5">
              <Label className="font-mono text-[11px] uppercase tracking-wider text-muted-foreground">Price ($/hr)</Label>
              <Input value={price} onChange={(e) => setPrice(e.target.value)} type="number" step="0.01" min="0.01" className="h-9 font-mono text-sm" />
            </div>
            <div className="space-y-1.5">
              <Label className="font-mono text-[11px] uppercase tracking-wider text-muted-foreground">Status</Label>
              <Select value={status} onValueChange={setStatus}>
                <SelectTrigger className="h-9 font-mono text-xs">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="ACTIVE">Active</SelectItem>
                  <SelectItem value="MAINTENANCE">Maintenance</SelectItem>
                  <SelectItem value="RETIRED">Retired</SelectItem>
                </SelectContent>
              </Select>
            </div>
          </div>
          <DialogFooter>
            <Button variant="ghost" onClick={() => setEditing(null)} className="font-mono text-xs">Cancel</Button>
            <Button onClick={saveEdit} disabled={saving} className="font-mono text-xs bg-primary text-primary-foreground hover:bg-primary/90">
              {saving ? "Saving..." : "Save"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog open={createOpen} onOpenChange={setCreateOpen}>
        <DialogContent className="bg-card border-border sm:max-w-lg">
          <DialogHeader>
            <DialogTitle className="tracking-tight">List a new GPU offer</DialogTitle>
            <DialogDescription className="text-xs text-muted-foreground">
              Marketplace sellers list capacity here. List price includes the platform commission.
            </DialogDescription>
          </DialogHeader>
          <div className="grid grid-cols-2 gap-3 py-1">
            {[
              { key: "name", label: "GPU NAME", placeholder: "H100 SXM" },
              { key: "model", label: "MODEL", placeholder: "NVIDIA H100 SXM" },
              { key: "vram", label: "VRAM (GB)", type: "number" },
              { key: "ram", label: "RAM (GB)", type: "number" },
              { key: "vcpus", label: "vCPUs", type: "number" },
              { key: "pricePerHour", label: "PRICE $/HR", type: "number" },
              { key: "region", label: "REGION", placeholder: "EU-RO-1" },
              { key: "datacenter", label: "DATACENTER", placeholder: "RO-1-1" },
              { key: "provider", label: "PROVIDER", placeholder: "Seller name" },
              { key: "stock", label: "UNITS", type: "number" },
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
              <Label className="font-mono text-[10px] uppercase tracking-wider text-muted-foreground">CLOUD TYPE</Label>
              <Select value={form.cloudType} onValueChange={(v) => setForm({ ...form, cloudType: v })}>
                <SelectTrigger className="h-9 font-mono text-xs">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="COMMUNITY">Community</SelectItem>
                  <SelectItem value="SECURE">Secure</SelectItem>
                </SelectContent>
              </Select>
            </div>
          </div>
          <DialogFooter>
            <Button variant="ghost" onClick={() => setCreateOpen(false)} className="font-mono text-xs">Cancel</Button>
            <Button onClick={createOffer} disabled={saving} className="font-mono text-xs bg-primary text-primary-foreground hover:bg-primary/90">
              {saving ? "Listing..." : "List offer"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}

function AdminTransactions() {
  const [txs, setTxs] = useState<Transaction[]>([]);
  const [type, setType] = useState("ALL");
  const [page, setPage] = useState(1);
  const [total, setTotal] = useState(0);
  const [totals, setTotals] = useState({ gross: 0, commission: 0, providerPayout: 0 });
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
        <p className="font-mono text-[11px] uppercase tracking-[0.18em] text-muted-foreground">{"// Admin"}</p>
        <h2 className="text-xl font-semibold tracking-tight mt-1">Transactions &amp; commission ledger</h2>
      </div>

      <div className="grid grid-cols-3 gap-3">
        {[
          { label: "GROSS", value: money(totals.gross) },
          { label: "COMMISSION", value: money(totals.commission), accent: true },
          { label: "PROVIDER SHARE", value: money(totals.providerPayout) },
        ].map((t) => (
          <div key={t.label} className="rounded-md border border-border bg-card p-3">
            <p className="font-mono text-[10px] uppercase tracking-wider text-muted-foreground">{t.label}</p>
            <p className={`font-mono text-lg mt-1 ${t.accent ? "text-[#a8e34c]" : ""}`}>{t.value}</p>
          </div>
        ))}
      </div>

      <div className="flex flex-wrap gap-1.5" role="group" aria-label="Type filter">
        {["ALL", "TOPUP", "USAGE", "ADJUSTMENT"].map((t) => (
          <button
            key={t}
            onClick={() => {
              setType(t);
              setPage(1);
            }}
            className={`h-7 px-2.5 rounded font-mono text-[11px] uppercase tracking-wider transition-colors ${
              type === t
                ? "bg-primary text-primary-foreground"
                : "border border-border text-muted-foreground hover:text-foreground"
            }`}
          >
            {t}
          </button>
        ))}
      </div>

      <div className="rounded-md border border-border bg-card max-h-[520px] overflow-y-auto nx-scroll">
        <Table>
          <TableHeader className="sticky top-0 bg-card z-10">
            <TableRow className="hover:bg-transparent border-border">
              <TableHead className="font-mono text-[10px] uppercase tracking-wider">Time</TableHead>
              <TableHead className="font-mono text-[10px] uppercase tracking-wider">User</TableHead>
              <TableHead className="font-mono text-[10px] uppercase tracking-wider">Type</TableHead>
              <TableHead className="font-mono text-[10px] uppercase tracking-wider hidden md:table-cell">Description</TableHead>
              <TableHead className="font-mono text-[10px] uppercase tracking-wider text-right">Amount</TableHead>
              <TableHead className="font-mono text-[10px] uppercase tracking-wider text-right hidden sm:table-cell">Commission</TableHead>
              <TableHead className="font-mono text-[10px] uppercase tracking-wider text-right hidden lg:table-cell">Provider</TableHead>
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
                  <TableCell className="font-mono text-[11px]">{tx.type}</TableCell>
                  <TableCell className="text-[11px] text-muted-foreground max-w-[220px] truncate hidden md:table-cell" title={tx.description}>
                    {tx.description}
                  </TableCell>
                  <TableCell className={`text-right font-mono text-xs ${tx.amount > 0 ? "text-[#61d9a8]" : tx.amount < 0 ? "text-[#f0b23e]" : ""}`}>
                    {tx.amount > 0 ? "+" : ""}
                    {money(tx.amount, 4)}
                  </TableCell>
                  <TableCell className="text-right font-mono text-[11px] text-[#a8e34c] hidden sm:table-cell">
                    {tx.commissionAmount ? money(tx.commissionAmount, 4) : "—"}
                  </TableCell>
                  <TableCell className="text-right font-mono text-[11px] text-muted-foreground hidden lg:table-cell">
                    {tx.providerPayout ? money(tx.providerPayout, 4) : "—"}
                  </TableCell>
                </TableRow>
              ))
            )}
            {!loading && !txs.length && (
              <TableRow className="border-border">
                <TableCell colSpan={7} className="py-10 text-center font-mono text-xs text-muted-foreground">
                  NO TRANSACTIONS FOR THIS FILTER
                </TableCell>
              </TableRow>
            )}
          </TableBody>
        </Table>
      </div>
      {pages > 1 && (
        <div className="flex items-center justify-between">
          <span className="font-mono text-[10px] text-muted-foreground">PAGE {page} / {pages} · {total} ROWS</span>
          <div className="flex gap-1.5">
            <Button size="sm" variant="outline" className="h-7 font-mono text-[11px]" onClick={() => setPage((p) => Math.max(1, p - 1))} disabled={page <= 1}>Prev</Button>
            <Button size="sm" variant="outline" className="h-7 font-mono text-[11px]" onClick={() => setPage((p) => Math.min(pages, p + 1))} disabled={page >= pages}>Next</Button>
          </div>
        </div>
      )}
    </div>
  );
}

function AdminSettings() {
  const [settings, setSettings] = useState<Record<string, string>>({});
  const [commission, setCommission] = useState("20");
  const [minTopup, setMinTopup] = useState("5");
  const [saving, setSaving] = useState(false);

  const load = useCallback(async () => {
    const res = await apiFetch<{ settings: Record<string, string> }>("/api/admin/settings");
    if (res.ok && res.data) {
      setSettings(res.data.settings);
      setCommission(String(Math.round(Number(res.data.settings.commissionRate) * 100)));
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
        title: "Settings saved",
        description: `Platform commission set to ${commission}%. Applied to all new usage events.`,
      });
      load();
    } else {
      toast({ title: "Save failed", description: res.error, variant: "destructive" });
    }
  }

  return (
    <div className="space-y-5 max-w-xl">
      <div>
        <p className="font-mono text-[11px] uppercase tracking-[0.18em] text-muted-foreground">{"// Admin"}</p>
        <h2 className="text-xl font-semibold tracking-tight mt-1">Platform settings</h2>
      </div>

      <div className="rounded-md border border-[#a8e34c]/25 bg-[#a8e34c]/[0.04] p-4 space-y-3">
        <div>
          <p className="font-mono text-[10px] uppercase tracking-wider text-[#a8e34c]">REVENUE MODEL</p>
          <p className="text-sm text-muted-foreground mt-1">
            Marketplace commission — the platform keeps this percentage of every billed usage second.
            Sellers receive the remainder.
          </p>
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="commission" className="font-mono text-[11px] uppercase tracking-wider text-muted-foreground">
            Commission rate (%)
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
          <div className="flex gap-1.5" role="group" aria-label="Preset commission rates">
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
            Minimum top-up ($)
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
          {saving ? "Saving..." : "Save settings"}
        </Button>
      </div>

      <div className="rounded-md border border-border bg-card p-4">
        <p className="font-mono text-[10px] uppercase tracking-wider text-muted-foreground mb-3">RAW CONFIG</p>
        <pre className="rounded-md bg-muted/60 p-3 font-mono text-[11px] overflow-x-auto nx-scroll">
{JSON.stringify(settings, null, 2)}
        </pre>
      </div>
    </div>
  );
}
