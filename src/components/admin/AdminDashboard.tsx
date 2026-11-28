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
import { apiFetch, dateLabel, money, type AdminStats } from "@/lib/client";

export default function AdminDashboard({ stats, reload }: { stats: AdminStats | null; reload: () => void }) {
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
    return <p className="font-mono text-xs text-muted-foreground">FAILED TO LOAD STATS</p>;
  }

  const chartData = stats.revenueByDay.map((d) => ({
    day: d.day.slice(5),
    gross: Math.round(d.gross * 100) / 100,
    commission: Math.round(d.commission * 100) / 100,
  }));

  const tiles = [
    { label: "GROSS VOLUME", value: money(stats.revenue.grossVolume), sub: `${stats.revenue.usageEvents} USAGE EVENTS`, accent: false },
    { label: "COMMISSION EARNED", value: money(stats.revenue.commissionEarned), sub: `RATE ${(stats.revenue.commissionRate * 100).toFixed(0)}%`, accent: true },
    { label: "PROVIDER PAYOUTS", value: money(stats.revenue.providerPayouts), sub: "SELLER BALANCE DUE", accent: false },
    { label: "TOTAL DEPOSITS", value: money(stats.revenue.totalTopups), sub: "SANDBOX RAIL", accent: false },
  ];

  return (
    <div className="space-y-5">
      <div>
        <p className="font-mono text-[11px] uppercase tracking-[0.18em] text-muted-foreground">{"// Admin"}</p>
        <h2 className="text-xl font-semibold tracking-tight mt-1">Platform economics</h2>
      </div>

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        {tiles.map((t) => (
          <div key={t.label} className="rounded-md border border-border bg-card p-4">
            <p className="font-mono text-[10px] uppercase tracking-wider text-muted-foreground">{t.label}</p>
            <p className={`font-mono text-2xl mt-2 ${t.accent ? "text-[#a8e34c]" : ""}`}>{t.value}</p>
            <p className="mt-1.5 font-mono text-[10px] text-muted-foreground">{t.sub}</p>
          </div>
        ))}
      </div>

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        {[
          { label: "USERS", value: String(stats.users.total), sub: `${stats.users.active30d} ACTIVE 30D` },
          { label: "RUNNING PODS", value: String(stats.pods.running), sub: `${stats.pods.total} LIFETIME` },
          { label: "GPU OFFERS", value: String(stats.inventory.offers), sub: `${stats.inventory.totalGpus} UNITS IN STOCK` },
          { label: "COMMISSION SHARE", value: `${(stats.revenue.commissionRate * 100).toFixed(0)}%`, sub: "OF EVERY RENTAL HOUR" },
        ].map((t) => (
          <div key={t.label} className="rounded-md border border-border bg-surface p-4">
            <p className="font-mono text-[10px] uppercase tracking-wider text-muted-foreground">{t.label}</p>
            <p className="font-mono text-xl mt-2">{t.value}</p>
            <p className="mt-1.5 font-mono text-[10px] text-muted-foreground">{t.sub}</p>
          </div>
        ))}
      </div>

      <div className="rounded-md border border-border bg-card p-4">
        <div className="flex items-center justify-between mb-4">
          <div>
            <p className="font-mono text-[10px] uppercase tracking-wider text-muted-foreground">REVENUE — LAST 14 DAYS</p>
            <p className="text-sm text-muted-foreground mt-0.5">Gross volume vs platform commission</p>
          </div>
          <div className="flex gap-3 font-mono text-[10px]">
            <span className="inline-flex items-center gap-1.5">
              <span className="h-1.5 w-4 rounded bg-[#a8e34c]" /> GROSS
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="h-1.5 w-4 rounded bg-[#61d9a8]" /> COMMISSION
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
        <p className="font-mono text-[10px] uppercase tracking-wider text-muted-foreground mb-3">TOP GPUS BY GROSS REVENUE</p>
        {stats.topGpus.length ? (
          <div className="space-y-2">
            {stats.topGpus.map((g) => {
              const max = stats.topGpus[0].gross || 1;
              return (
                <div key={g.name} className="flex items-center gap-3">
                  <span className="font-mono text-xs w-32 shrink-0 truncate">{g.name}</span>
                  <div className="flex-1 h-2 rounded bg-muted overflow-hidden">
                    <div
                      className="h-full rounded bg-[#a8e34c]"
                      style={{ width: `${Math.max(4, (g.gross / max) * 100)}%` }}
                    />
                  </div>
                  <span className="font-mono text-[10px] text-muted-foreground w-40 text-right shrink-0">
                    {money(g.gross)} · {g.jobs} JOBS
                  </span>
                </div>
              );
            })}
          </div>
        ) : (
          <p className="font-mono text-xs text-muted-foreground py-4 text-center">NO USAGE DATA YET</p>
        )}
      </div>
    </div>
  );
}

export function AdminUsers({ onCount }: { onCount?: (n: number) => void }) {
  const [users, setUsers] = useState<Array<{
    id: string;
    email: string;
    name: string;
    role: string;
    status: string;
    balance: number;
    totalSpent: number;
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
    setEditBalance(u.balance.toFixed(2));
  }

  async function saveUser() {
    if (!editing) return;
    setSaving(true);
    const res = await apiFetch(`/api/admin/users/${editing.id}`, {
      method: "PATCH",
      body: JSON.stringify({ balance: Number(editBalance) }),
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
          <p className="font-mono text-[11px] uppercase tracking-[0.18em] text-muted-foreground">{"// Admin"}</p>
          <h2 className="text-xl font-semibold tracking-tight mt-1">Users</h2>
        </div>
        <input
          value={q}
          onChange={(e) => setQ(e.target.value)}
          placeholder="Search email or name..."
          className="h-9 rounded-md border border-border bg-card px-3 font-mono text-xs w-full sm:w-56 outline-none focus:ring-1 focus:ring-[#a8e34c]/50"
          aria-label="Search users"
        />
      </div>

      <div className="rounded-md border border-border bg-card max-h-[520px] overflow-y-auto nx-scroll">
        <table className="w-full text-sm">
          <thead className="sticky top-0 bg-card z-10 border-b border-border">
            <tr className="font-mono text-[10px] uppercase tracking-wider text-muted-foreground">
              <th className="text-left px-4 py-2.5 font-medium">User</th>
              <th className="text-left px-4 py-2.5 font-medium hidden md:table-cell">Status</th>
              <th className="text-right px-4 py-2.5 font-medium">Balance</th>
              <th className="text-right px-4 py-2.5 font-medium hidden sm:table-cell">Spent</th>
              <th className="text-right px-4 py-2.5 font-medium hidden lg:table-cell">Pods</th>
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
                          ADMIN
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
                      title="Toggle suspension"
                    >
                      <span className={`h-1.5 w-1.5 rounded-full ${u.status === "ACTIVE" ? "bg-[#61d9a8]" : "bg-[#e46a6a]"}`} />
                      {u.status}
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
                      Adjust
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
          <span className="font-mono text-[10px] text-muted-foreground">PAGE {page} / {pages} · {total} USERS</span>
          <div className="flex gap-1.5">
            <Button size="sm" variant="outline" className="h-7 font-mono text-[11px]" onClick={() => setPage((p) => Math.max(1, p - 1))} disabled={page <= 1}>Prev</Button>
            <Button size="sm" variant="outline" className="h-7 font-mono text-[11px]" onClick={() => setPage((p) => Math.min(pages, p + 1))} disabled={page >= pages}>Next</Button>
          </div>
        </div>
      )}

      {editing && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4" role="dialog" aria-modal="true">
          <div className="w-full max-w-sm rounded-md border border-border bg-card p-5">
            <p className="font-mono text-[10px] uppercase tracking-wider text-muted-foreground">ADJUST BALANCE</p>
            <p className="text-sm font-medium mt-1">{editing.name}</p>
            <p className="font-mono text-[10px] text-muted-foreground">{editing.email}</p>
            <label className="block mt-4 font-mono text-[11px] uppercase tracking-wider text-muted-foreground" htmlFor="edit-balance">
              New balance (USD)
            </label>
            <input
              id="edit-balance"
              type="number"
              value={editBalance}
              onChange={(e) => setEditBalance(e.target.value)}
              className="mt-1.5 h-9 w-full rounded-md border border-border bg-background px-3 font-mono text-sm outline-none focus:ring-1 focus:ring-[#a8e34c]/50"
            />
            <div className="flex justify-end gap-2 mt-4">
              <Button variant="ghost" size="sm" className="h-8 font-mono text-xs" onClick={() => setEditing(null)}>Cancel</Button>
              <Button size="sm" className="h-8 font-mono text-xs bg-primary text-primary-foreground hover:bg-primary/90" onClick={saveUser} disabled={saving}>
                {saving ? "Saving..." : "Save"}
              </Button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

export function AdminSecurity() {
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
          <p className="font-mono text-[11px] uppercase tracking-[0.18em] text-muted-foreground">{"// Admin"}</p>
          <h2 className="text-xl font-semibold tracking-tight mt-1">Security audit</h2>
        </div>
        <div className="flex gap-2 font-mono text-xs">
          <span className="rounded border border-border px-2 py-1">
            WARN <span className="text-[#f0b23e]">{counters.warnings}</span>
          </span>
          <span className="rounded border border-border px-2 py-1">
            CRIT <span className="text-[#e46a6a]">{counters.critical}</span>
          </span>
        </div>
      </div>

      <div className="flex flex-wrap gap-1.5" role="group" aria-label="Severity filter">
        {["ALL", "INFO", "NOTICE", "WARNING", "CRITICAL"].map((s) => (
          <button
            key={s}
            onClick={() => {
              setSeverity(s);
              setPage(1);
            }}
            className={`h-7 px-2.5 rounded font-mono text-[11px] uppercase tracking-wider transition-colors ${
              severity === s
                ? "bg-primary text-primary-foreground"
                : "border border-border text-muted-foreground hover:text-foreground"
            }`}
          >
            {s}
          </button>
        ))}
      </div>

      <div className="rounded-md border border-border bg-card max-h-[520px] overflow-y-auto nx-scroll">
        <table className="w-full text-sm">
          <thead className="sticky top-0 bg-card z-10 border-b border-border">
            <tr className="font-mono text-[10px] uppercase tracking-wider text-muted-foreground">
              <th className="text-left px-4 py-2.5 font-medium">Time</th>
              <th className="text-left px-4 py-2.5 font-medium">Severity</th>
              <th className="text-left px-4 py-2.5 font-medium">Action</th>
              <th className="text-left px-4 py-2.5 font-medium hidden md:table-cell">Actor</th>
              <th className="text-left px-4 py-2.5 font-medium hidden lg:table-cell">IP</th>
              <th className="text-left px-4 py-2.5 font-medium hidden xl:table-cell">Detail</th>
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
                          : l.severity === "WARNING"
                            ? "border-[#f0b23e]/50 text-[#f0b23e]"
                            : l.severity === "NOTICE"
                              ? "border-[#61d9a8]/40 text-[#61d9a8]"
                              : "border-border text-muted-foreground"
                      }`}
                    >
                      {l.severity}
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
                  NO EVENTS FOR THIS FILTER
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
      {pages > 1 && (
        <div className="flex items-center justify-between">
          <span className="font-mono text-[10px] text-muted-foreground">PAGE {page} / {pages} · {total} EVENTS</span>
          <div className="flex gap-1.5">
            <Button size="sm" variant="outline" className="h-7 font-mono text-[11px]" onClick={() => setPage((p) => Math.max(1, p - 1))} disabled={page <= 1}>Prev</Button>
            <Button size="sm" variant="outline" className="h-7 font-mono text-[11px]" onClick={() => setPage((p) => Math.min(pages, p + 1))} disabled={page >= pages}>Next</Button>
          </div>
        </div>
      )}
    </div>
  );
}
