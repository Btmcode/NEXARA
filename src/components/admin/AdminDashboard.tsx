"use client";

import { useCallback, useEffect, useState } from "react";
import { Button } from "@/components/ui/button";
import {
  ResponsiveContainer,
  AreaChart,
  Area,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid,
} from "recharts";
import { apiFetch, dateLabel, money, microsToUsd, type AdminStats } from "@/lib/client";
import { useI18n } from "@/components/i18n/language-provider";
import { fmt, labelFor } from "@/lib/i18n";

export default function AdminDashboard({ stats, reload }: { stats: AdminStats | null; reload: () => void }) {
  const { t } = useI18n();
  const loading = !stats;

  useEffect(() => {
    const t = setInterval(reload, 20000);
    return () => clearInterval(t);
  }, [reload]);

  if (loading && !stats) {
    return (
      <div className="space-y-3">
        {Array.from({ length: 2 }).map((_, i) => (
          <div key={i} className="h-28 rounded-md nx-shimmer" />
        ))}
      </div>
    );
  }

  if (!stats) {
    return <p className="font-mono text-xs text-muted-foreground">{t.admin.dashboard.loadFailed}</p>;
  }

  const chartData = stats.revenueByDay.map((d) => ({
    day: d.day.slice(5),
    gross: microsToUsd(d.gross),
    commission: microsToUsd(d.commission),
  }));

  const tiles = [
    { label: t.admin.dashboard.tiles.grossVolume, value: money(stats.revenue.grossVolume), sub: fmt(t.admin.dashboard.tiles.usageEvents, { n: stats.revenue.usageEvents }), accent: false },
    { label: t.admin.dashboard.tiles.commissionEarned, value: money(stats.revenue.commissionEarned), sub: fmt(t.admin.dashboard.tiles.rate, { pct: (stats.revenue.commissionRate * 100).toFixed(0) }), accent: true },
    { label: t.admin.dashboard.tiles.providerPayouts, value: money(stats.revenue.providerPayouts), sub: t.admin.dashboard.tiles.sellerBalanceDue, accent: false },
    { label: t.admin.dashboard.tiles.totalDeposits, value: money(stats.revenue.totalTopups), sub: t.admin.dashboard.tiles.sandboxRail, accent: false },
  ];

  return (
    <div className="space-y-5">
      <div>
        <p className="font-mono text-[11px] uppercase tracking-[0.18em] text-muted-foreground">{t.admin.eyebrow}</p>
        <h2 className="text-xl font-semibold tracking-tight mt-1">{t.admin.dashboard.title}</h2>
      </div>

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        {tiles.map((tile) => (
          <div key={tile.label} className="rounded-md border border-border bg-card p-4">
            <p className="font-mono text-[10px] uppercase tracking-wider text-muted-foreground">{tile.label}</p>
            <p className={`font-mono text-2xl mt-2 ${tile.accent ? "text-[#a8e34c]" : ""}`}>{tile.value}</p>
            <p className="mt-1.5 font-mono text-[10px] text-muted-foreground">{tile.sub}</p>
          </div>
        ))}
      </div>

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        {[
          { label: t.admin.dashboard.stats.users, value: String(stats.users.total), sub: fmt(t.admin.dashboard.stats.active30d, { n: stats.users.active30d }) },
          { label: t.admin.dashboard.stats.runningPods, value: String(stats.pods.running), sub: fmt(t.admin.dashboard.stats.lifetime, { n: stats.pods.total }) },
          { label: t.admin.dashboard.stats.gpuOffers, value: String(stats.inventory.offers), sub: fmt(t.admin.dashboard.stats.unitsInStock, { n: stats.inventory.totalGpus }) },
          { label: t.admin.dashboard.stats.commissionShare, value: `${(stats.revenue.commissionRate * 100).toFixed(0)}%`, sub: t.admin.dashboard.stats.ofEveryRentalHour },
        ].map((tile) => (
          <div key={tile.label} className="rounded-md border border-border bg-surface p-4">
            <p className="font-mono text-[10px] uppercase tracking-wider text-muted-foreground">{tile.label}</p>
            <p className="font-mono text-xl mt-2">{tile.value}</p>
            <p className="mt-1.5 font-mono text-[10px] text-muted-foreground">{tile.sub}</p>
          </div>
        ))}
      </div>

      <div className="rounded-md border border-border bg-card p-4">
        <div className="flex items-center justify-between mb-4">
          <div>
            <p className="font-mono text-[10px] uppercase tracking-wider text-muted-foreground">{t.admin.dashboard.chart.title}</p>
            <p className="text-sm text-muted-foreground mt-0.5">{t.admin.dashboard.chart.subtitle}</p>
          </div>
          <div className="flex gap-3 font-mono text-[10px]">
            <span className="inline-flex items-center gap-1.5">
              <span className="h-1.5 w-4 rounded bg-[#a8e34c]" /> {t.admin.dashboard.chart.gross}
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="h-1.5 w-4 rounded bg-[#61d9a8]" /> {t.admin.dashboard.chart.commission}
            </span>
          </div>
        </div>
        <div className="h-56">
          <ResponsiveContainer width="100%" height="100%">
            <AreaChart data={chartData} margin={{ top: 4, right: 8, left: -18, bottom: 0 }}>
              <defs>
                <linearGradient id="gGross" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor="#a8e34c" stopOpacity={0.35} />
                  <stop offset="100%" stopColor="#a8e34c" stopOpacity={0.02} />
                </linearGradient>
                <linearGradient id="gComm" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor="#61d9a8" stopOpacity={0.3} />
                  <stop offset="100%" stopColor="#61d9a8" stopOpacity={0.02} />
                </linearGradient>
              </defs>
              <CartesianGrid stroke="#232a35" strokeDasharray="3 3" vertical={false} />
              <XAxis dataKey="day" tick={{ fill: "#8b93a5", fontSize: 10, fontFamily: "JetBrains Mono" }} axisLine={{ stroke: "#232a35" }} tickLine={false} />
              <YAxis tick={{ fill: "#8b93a5", fontSize: 10, fontFamily: "JetBrains Mono" }} axisLine={false} tickLine={false} />
              <Tooltip
                contentStyle={{
                  background: "#10141b",
                  border: "1px solid #232a35",
                  borderRadius: 6,
                  fontFamily: "JetBrains Mono",
                  fontSize: 11,
                }}
                labelStyle={{ color: "#f2f4f8" }}
                formatter={(value: number | string) => `$${Number(value).toFixed(2)}`}
              />
              <Area type="monotone" dataKey="gross" stroke="#a8e34c" strokeWidth={1.5} fill="url(#gGross)" />
              <Area type="monotone" dataKey="commission" stroke="#61d9a8" strokeWidth={1.5} fill="url(#gComm)" />
            </AreaChart>
          </ResponsiveContainer>
        </div>
      </div>

      <div className="rounded-md border border-border bg-card p-4">
        <p className="font-mono text-[10px] uppercase tracking-wider text-muted-foreground mb-3">{t.admin.dashboard.topGpus}</p>
        {stats.topGpus.length ? (
          <div className="space-y-2">
            {stats.topGpus.map((g) => {
              const max = microsToUsd(stats.topGpus[0].gross) || 1;
              const grossUsd = microsToUsd(g.gross);
              return (
                <div key={g.name} className="flex items-center gap-3">
                  <span className="font-mono text-xs w-32 shrink-0 truncate">{g.name}</span>
                  <div className="flex-1 h-2 rounded bg-muted overflow-hidden">
                    <div
                      className="h-full rounded bg-[#a8e34c]"
                      style={{ width: `${Math.max(4, (grossUsd / max) * 100)}%` }}
                    />
                  </div>
                  <span className="font-mono text-[10px] text-muted-foreground w-40 text-right shrink-0">
                    {money(g.gross)} · {fmt(t.admin.dashboard.jobs, { n: g.jobs })}
                  </span>
                </div>
              );
            })}
          </div>
        ) : (
          <p className="font-mono text-xs text-muted-foreground py-4 text-center">{t.admin.dashboard.noUsageData}</p>
        )}
      </div>
    </div>
  );
}

export function AdminUsers({ onCount }: { onCount?: (n: number) => void }) {
  const { t } = useI18n();
  const [users, setUsers] = useState<Array<{
    id: string;
    email: string;
    name: string;
    role: string;
    status: string;
    balance: string;
    totalSpent: string;
    lastLoginAt: string | null;
    createdAt: string;
    _count: { pods: number };
  }>>([]);
  const [loading, setLoading] = useState(true);
  const [q, setQ] = useState("");
  const [page, setPage] = useState(1);
  const [total, setTotal] = useState(0);
  const [editing, setEditing] = useState<typeof users[number] | null>(null);
  const [editBalance, setEditBalance] = useState("");
  const [editReason, setEditReason] = useState("");
  const [saving, setSaving] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    const params = new URLSearchParams({ page: String(page) });
    if (q.trim()) params.set("q", q.trim());
    const res = await apiFetch<{ users: typeof users; total: number }>(
      `/api/admin/users?${params.toString()}`
    );
    if (res.ok && res.data) {
      setUsers(res.data.users);
      setTotal(res.data.total);
      onCount?.(res.data.total);
    }
    setLoading(false);
  }, [q, page, onCount]);

  useEffect(() => {
    const t = setTimeout(load, q ? 300 : 0);
    return () => clearTimeout(t);
  }, [load]);

  function openEdit(u: (typeof users)[number]) {
    setEditing(u);
    setEditBalance(microsToUsd(u.balance).toFixed(2));
    setEditReason("");
  }

  async function saveUser() {
    if (!editing) return;
    setSaving(true);
    const res = await apiFetch(`/api/admin/users/${editing.id}`, {
      method: "PATCH",
      body: JSON.stringify({ balance: Number(editBalance), reason: editReason.trim() }),
    });
    setSaving(false);
    if (res.ok) {
      setEditing(null);
      load();
    }
  }

  async function setFlag(u: (typeof users)[number], patch: Record<string, string>) {
    const res = await apiFetch(`/api/admin/users/${u.id}`, {
      method: "PATCH",
      body: JSON.stringify(patch),
    });
    if (res.ok) load();
  }

  const pages = Math.ceil(total / 20);

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <p className="font-mono text-[11px] uppercase tracking-[0.18em] text-muted-foreground">{t.admin.eyebrow}</p>
          <h2 className="text-xl font-semibold tracking-tight mt-1">{t.admin.users.title}</h2>
        </div>
        <input
          value={q}
          onChange={(e) => setQ(e.target.value)}
          placeholder={t.admin.users.searchPlaceholder}
          className="h-9 rounded-md border border-border bg-card px-3 font-mono text-xs w-full sm:w-56 outline-none focus:ring-1 focus:ring-[#a8e34c]/50"
          aria-label={t.admin.users.searchAria}
        />
      </div>

      <div className="rounded-md border border-border bg-card max-h-[520px] overflow-y-auto nx-scroll">
        <table className="w-full text-sm">
          <thead className="sticky top-0 bg-card z-10 border-b border-border">
            <tr className="font-mono text-[10px] uppercase tracking-wider text-muted-foreground">
              <th className="text-left px-4 py-2.5 font-medium">{t.admin.users.headers.user}</th>
              <th className="text-left px-4 py-2.5 font-medium hidden md:table-cell">{t.admin.users.headers.status}</th>
              <th className="text-right px-4 py-2.5 font-medium">{t.admin.users.headers.balance}</th>
              <th className="text-right px-4 py-2.5 font-medium hidden sm:table-cell">{t.admin.users.headers.spent}</th>
              <th className="text-right px-4 py-2.5 font-medium hidden lg:table-cell">{t.admin.users.headers.pods}</th>
              <th className="text-right px-4 py-2.5 font-medium w-40" />
            </tr>
          </thead>
          <tbody>
            {loading && !users.length ? (
              <tr>
                <td colSpan={6} className="px-4 py-3">
                  <div className="h-4 w-full rounded nx-shimmer" />
                </td>
              </tr>
            ) : (
              users.map((u) => (
                <tr key={u.id} className="border-t border-border hover:bg-muted/40">
                  <td className="px-4 py-2.5">
                    <div className="flex items-center gap-2">
                      <span className="font-medium">{u.name}</span>
                      {u.role === "ADMIN" && (
                        <span className="font-mono text-[9px] border border-[#a8e34c]/50 text-[#a8e34c] rounded px-1 py-px">
                          {t.admin.users.adminBadge}
                        </span>
                      )}
                    </div>
                    <div className="font-mono text-[10px] text-muted-foreground">{u.email}</div>
                  </td>
                  <td className="px-4 py-2.5 hidden md:table-cell">
                    <button
                      onClick={() => setFlag(u, { status: u.status === "ACTIVE" ? "SUSPENDED" : "ACTIVE" })}
                      className={`font-mono text-[11px] inline-flex items-center gap-1.5 hover:underline underline-offset-2 ${
                        u.status === "ACTIVE" ? "text-[#61d9a8]" : "text-[#e46a6a]"
                      }`}
                      title={t.admin.users.toggleSuspension}
                    >
                      <span className={`h-1.5 w-1.5 rounded-full ${u.status === "ACTIVE" ? "bg-[#61d9a8]" : "bg-[#e46a6a]"}`} />
                      {labelFor(t.common.status, u.status)}
                    </button>
                  </td>
                  <td className="px-4 py-2.5 text-right font-mono text-sm">{money(u.balance)}</td>
                  <td className="px-4 py-2.5 text-right font-mono text-xs text-muted-foreground hidden sm:table-cell">
                    {money(u.totalSpent)}
                  </td>
                  <td className="px-4 py-2.5 text-right font-mono text-xs hidden lg:table-cell">{u._count.pods}</td>
                  <td className="px-4 py-2.5 text-right">
                    <button
                      onClick={() => openEdit(u)}
                      className="h-7 px-2 rounded border border-border font-mono text-[11px] hover:border-[#a8e34c] hover:text-[#a8e34c]"
                    >
                      {t.admin.users.adjust}
                    </button>
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>
      {pages > 1 && (
        <div className="flex items-center justify-between">
          <span className="font-mono text-[10px] text-muted-foreground">{fmt(t.admin.users.pageInfo, { page, pages, total })}</span>
          <div className="flex gap-1.5">
            <Button size="sm" variant="outline" className="h-7 font-mono text-[11px]" onClick={() => setPage((p) => Math.max(1, p - 1))} disabled={page <= 1}>{t.common.prev}</Button>
            <Button size="sm" variant="outline" className="h-7 font-mono text-[11px]" onClick={() => setPage((p) => Math.min(pages, p + 1))} disabled={page >= pages}>{t.common.next}</Button>
          </div>
        </div>
      )}

      {editing && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4" role="dialog" aria-modal="true">
          <div className="w-full max-w-sm rounded-md border border-border bg-card p-5">
            <p className="font-mono text-[10px] uppercase tracking-wider text-muted-foreground">{t.admin.users.dialog.title}</p>
            <p className="text-sm font-medium mt-1">{editing.name}</p>
            <p className="font-mono text-[10px] text-muted-foreground">{editing.email}</p>
            <label className="block mt-4 font-mono text-[11px] uppercase tracking-wider text-muted-foreground" htmlFor="edit-balance">
              {t.admin.users.dialog.newBalance}
            </label>
            <input
              id="edit-balance"
              type="number"
              value={editBalance}
              onChange={(e) => setEditBalance(e.target.value)}
              className="mt-1.5 h-9 w-full rounded-md border border-border bg-background px-3 font-mono text-sm outline-none focus:ring-1 focus:ring-[#a8e34c]/50"
            />
            <label className="block mt-3 font-mono text-[11px] uppercase tracking-wider text-muted-foreground" htmlFor="edit-reason">
              Reason
            </label>
            <input
              id="edit-reason"
              type="text"
              value={editReason}
              onChange={(e) => setEditReason(e.target.value)}
              placeholder="Why this balance is changing"
              className="mt-1.5 h-9 w-full rounded-md border border-border bg-background px-3 font-mono text-sm outline-none focus:ring-1 focus:ring-[#a8e34c]/50"
            />
            <div className="flex justify-end gap-2 mt-4">
              <Button variant="ghost" size="sm" className="h-8 font-mono text-xs" onClick={() => setEditing(null)}>{t.common.cancel}</Button>
              <Button size="sm" className="h-8 font-mono text-xs bg-primary text-primary-foreground hover:bg-primary/90" onClick={saveUser} disabled={saving}>
                {saving ? t.common.saving : t.common.save}
              </Button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

export function AdminSecurity() {
  const { t } = useI18n();
  const [logs, setLogs] = useState<Array<{
    id: string;
    action: string;
    severity: string;
    ip: string;
    userAgent: string;
    detail: string;
    createdAt: string;
    user?: { email: string } | null;
  }>>([]);
  const [severity, setSeverity] = useState("ALL");
  const [page, setPage] = useState(1);
  const [total, setTotal] = useState(0);
  const [counters, setCounters] = useState({ warnings: 0, critical: 0 });
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    setLoading(true);
    const params = new URLSearchParams({ page: String(page) });
    if (severity !== "ALL") params.set("severity", severity);
    const res = await apiFetch<{
      logs: typeof logs;
      total: number;
      counters: { warnings: number; critical: number };
    }>(`/api/admin/security-logs?${params.toString()}`);
    if (res.ok && res.data) {
      setLogs(res.data.logs);
      setTotal(res.data.total);
      setCounters(res.data.counters);
    }
    setLoading(false);
  }, [severity, page]);

  useEffect(() => {
    const t = setTimeout(load, 0);
    const interval = setInterval(() => {
      load();
    }, 15000);
    return () => {
      clearTimeout(t);
      clearInterval(interval);
    };
  }, [load]);

  const pages = Math.ceil(total / 30);

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <p className="font-mono text-[11px] uppercase tracking-[0.18em] text-muted-foreground">{t.admin.eyebrow}</p>
          <h2 className="text-xl font-semibold tracking-tight mt-1">{t.admin.security.title}</h2>
        </div>
        <div className="flex gap-2 font-mono text-xs">
          <span className="rounded border border-border px-2 py-1">
            {t.admin.security.warn} <span className="text-[#f0b23e]">{counters.warnings}</span>
          </span>
          <span className="rounded border border-border px-2 py-1">
            {t.admin.security.crit} <span className="text-[#e46a6a]">{counters.critical}</span>
          </span>
        </div>
      </div>

      <div className="flex flex-wrap gap-1.5" role="group" aria-label={t.admin.security.filterAria}>
        {["ALL", "INFO", "WARN", "CRITICAL"].map((sev) => (
          <button
            key={sev}
            onClick={() => {
              setSeverity(sev);
              setPage(1);
            }}
            className={`h-7 px-2.5 rounded font-mono text-[11px] uppercase tracking-wider transition-colors ${
              severity === sev
                ? "bg-primary text-primary-foreground"
                : "border border-border text-muted-foreground hover:text-foreground"
            }`}
          >
            {sev === "ALL" ? t.common.filterAll : labelFor(t.common.severity, sev === "WARN" ? "WARNING" : sev)}
          </button>
        ))}
      </div>

      <div className="rounded-md border border-border bg-card max-h-[520px] overflow-y-auto nx-scroll">
        <table className="w-full text-sm">
          <thead className="sticky top-0 bg-card z-10 border-b border-border">
            <tr className="font-mono text-[10px] uppercase tracking-wider text-muted-foreground">
              <th className="text-left px-4 py-2.5 font-medium">{t.admin.security.headers.time}</th>
              <th className="text-left px-4 py-2.5 font-medium">{t.admin.security.headers.severity}</th>
              <th className="text-left px-4 py-2.5 font-medium">{t.admin.security.headers.action}</th>
              <th className="text-left px-4 py-2.5 font-medium hidden md:table-cell">{t.admin.security.headers.actor}</th>
              <th className="text-left px-4 py-2.5 font-medium hidden lg:table-cell">{t.admin.security.headers.ip}</th>
              <th className="text-left px-4 py-2.5 font-medium hidden xl:table-cell">{t.admin.security.headers.detail}</th>
            </tr>
          </thead>
          <tbody>
            {loading && !logs.length ? (
              <tr>
                <td colSpan={6} className="px-4 py-3">
                  <div className="h-4 w-full rounded nx-shimmer" />
                </td>
              </tr>
            ) : (
              logs.map((l) => (
                <tr key={l.id} className="border-t border-border hover:bg-muted/40 align-top">
                  <td className="px-4 py-2.5 font-mono text-[11px] text-muted-foreground whitespace-nowrap">
                    {dateLabel(l.createdAt)}
                  </td>
                  <td className="px-4 py-2.5">
                    <span
                      className={`font-mono text-[10px] rounded px-1.5 py-0.5 border ${
                        l.severity === "CRITICAL"
                          ? "border-[#e46a6a]/50 text-[#e46a6a]"
                          : l.severity === "WARN"
                            ? "border-[#f0b23e]/50 text-[#f0b23e]"
                            : "border-border text-muted-foreground"
                      }`}
                    >
                      {labelFor(t.common.severity, l.severity === "WARN" ? "WARNING" : l.severity)}
                    </span>
                  </td>
                  <td className="px-4 py-2.5 font-mono text-xs">{l.action}</td>
                  <td className="px-4 py-2.5 font-mono text-[11px] text-muted-foreground hidden md:table-cell">
                    {l.user?.email || "—"}
                  </td>
                  <td className="px-4 py-2.5 font-mono text-[11px] text-muted-foreground hidden lg:table-cell">
                    {l.ip || "—"}
                  </td>
                  <td className="px-4 py-2.5 text-[11px] text-muted-foreground max-w-[260px] truncate hidden xl:table-cell" title={l.detail}>
                    {l.detail}
                  </td>
                </tr>
              ))
            )}
            {!loading && !logs.length && (
              <tr>
                <td colSpan={6} className="px-4 py-10 text-center font-mono text-xs text-muted-foreground">
                  {t.admin.security.empty}
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
      {pages > 1 && (
        <div className="flex items-center justify-between">
          <span className="font-mono text-[10px] text-muted-foreground">{fmt(t.admin.security.pageInfo, { page, pages, total })}</span>
          <div className="flex gap-1.5">
            <Button size="sm" variant="outline" className="h-7 font-mono text-[11px]" onClick={() => setPage((p) => Math.max(1, p - 1))} disabled={page <= 1}>{t.common.prev}</Button>
            <Button size="sm" variant="outline" className="h-7 font-mono text-[11px]" onClick={() => setPage((p) => Math.min(pages, p + 1))} disabled={page >= pages}>{t.common.next}</Button>
          </div>
        </div>
      )}
    </div>
  );
}
