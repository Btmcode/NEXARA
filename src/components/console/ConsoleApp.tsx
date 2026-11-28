"use client";

import { useCallback, useEffect, useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { apiFetch, money, priceLabel, type BillingSummary, type Pod, type SessionUser } from "@/lib/client";
import Marketplace from "./Marketplace";
import Pods from "./Pods";
import Billing from "./Billing";
import { toast } from "@/hooks/use-toast";

interface ConsoleAppProps {
  user: SessionUser;
  onLogout: () => void;
  onRefreshUser: () => void;
  onGoAdmin?: () => void;
}

type Tab = "overview" | "marketplace" | "pods" | "billing" | "settings";

const NAV: Array<{ id: Tab; label: string; hint: string }> = [
  { id: "overview", label: "Overview", hint: "01" },
  { id: "marketplace", label: "Marketplace", hint: "02" },
  { id: "pods", label: "Pods", hint: "03" },
  { id: "billing", label: "Billing", hint: "04" },
  { id: "settings", label: "API & Access", hint: "05" },
];

export default function ConsoleApp({ user, onLogout, onRefreshUser, onGoAdmin }: ConsoleAppProps) {
  const [tab, setTab] = useState<Tab>("overview");
  const [summary, setSummary] = useState<BillingSummary | null>(null);
  const [pods, setPods] = useState<Pod[]>([]);
  const [mobileNavOpen, setMobileNavOpen] = useState(false);

  const loadSummary = useCallback(async () => {
    const res = await apiFetch<BillingSummary>("/api/billing");
    if (res.ok && res.data) setSummary(res.data);
  }, []);

  const loadPods = useCallback(async () => {
    const res = await apiFetch<{ pods: Pod[] }>("/api/pods");
    if (res.ok && res.data) setPods(res.data.pods);
  }, []);

  const refreshAll = useCallback(() => {
    loadSummary();
    loadPods();
    onRefreshUser();
  }, [loadSummary, loadPods, onRefreshUser]);

  useEffect(() => {
    const t = setTimeout(refreshAll, 0);
    const interval = setInterval(refreshAll, 30000);
    return () => {
      clearTimeout(t);
      clearInterval(interval);
    };
  }, [refreshAll]);

  const running = pods.filter((p) => p.status === "RUNNING");

  async function rotateKey() {
    const res = await apiFetch<{ apiKey: string }>("/api/settings/rotate-key", { method: "POST" });
    if (res.ok && res.data) {
      toast({ title: "API key rotated", description: "Update any clients using the old key." });
      onRefreshUser();
      setKey(res.data.apiKey);
    } else {
      toast({ title: "Rotation failed", description: res.error, variant: "destructive" });
    }
  }

  const [key, setKey] = useState(user.apiKey ?? "");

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
            <span className="hidden sm:inline font-mono text-[10px] text-muted-foreground tracking-wider border border-border rounded px-1.5 py-0.5">
              CONSOLE
            </span>
          </div>
          <div className="flex items-center gap-3">
            <div className="hidden sm:block text-right">
              <p className="font-mono text-[10px] uppercase tracking-wider text-muted-foreground">Balance</p>
              <p className="font-mono text-sm font-semibold text-[#a8e34c]">
                {money(summary?.balance ?? user.balance)}
              </p>
            </div>
            {user.role === "ADMIN" && onGoAdmin && (
              <Button
                variant="outline"
                size="sm"
                onClick={onGoAdmin}
                className="h-9 font-mono text-xs border-[#a8e34c]/40 text-[#a8e34c] hover:bg-[#a8e34c]/10"
              >
                Admin panel
              </Button>
            )}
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
          <nav className="space-y-1" aria-label="Console navigation">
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
            <p className="uppercase tracking-wider">METERING</p>
            <p className="flex justify-between">
              <span>ACTIVE PODS</span>
              <span className="text-foreground">{running.length}</span>
            </p>
            <p className="flex justify-between">
              <span>BURN / HR</span>
              <span className="text-[#a8e34c]">{money(summary?.burnPerHour ?? 0)}</span>
            </p>
            <p className="flex justify-between">
              <span>PENDING</span>
              <span>{money(summary?.pendingUsage ?? 0, 4)}</span>
            </p>
          </div>
        </aside>

        <main className="flex-1 min-w-0 p-4 lg:p-6">
          {tab === "overview" && (
            <Overview
              summary={summary}
              pods={pods}
              onNavigate={setTab}
            />
          )}
          {tab === "marketplace" && (
            <Marketplace balance={summary?.balance ?? user.balance} onDeployed={refreshAll} />
          )}
          {tab === "pods" && <Pods onChanged={refreshAll} />}
          {tab === "billing" && <Billing summary={summary} onChanged={refreshAll} />}
          {tab === "settings" && (
            <SettingsTab user={user} key_={key} setKey={setKey} rotateKey={rotateKey} />
          )}
        </main>
      </div>

      <footer className="mt-auto border-t border-border">
        <div className="flex flex-wrap items-center justify-between gap-2 px-4 lg:px-6 h-11 font-mono text-[10px] text-muted-foreground">
          <span>© 2025 NEXARA SYSTEMS LTD.</span>
          <span className="inline-flex items-center gap-1.5">
            <span className="h-1.5 w-1.5 rounded-full bg-[#a8e34c] nx-pip" />
            METERING ONLINE · 5S TICK
          </span>
        </div>
      </footer>
    </div>
  );
}

function Overview({
  summary,
  pods,
  onNavigate,
}: {
  summary: BillingSummary | null;
  pods: Pod[];
  onNavigate: (tab: Tab) => void;
}) {
  const running = pods.filter((p) => p.status === "RUNNING");
  return (
    <div className="space-y-5">
      <div>
        <p className="font-mono text-[11px] uppercase tracking-[0.18em] text-muted-foreground">{"// Overview"}</p>
        <h2 className="text-xl font-semibold tracking-tight mt-1">Operations dashboard</h2>
      </div>

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <div className="rounded-md border border-border bg-card p-4">
          <p className="font-mono text-[10px] uppercase tracking-wider text-muted-foreground">BALANCE</p>
          <p className="font-mono text-2xl mt-2 text-[#a8e34c]">{money(summary?.balance ?? 0)}</p>
          <button
            onClick={() => onNavigate("billing")}
            className="mt-2 font-mono text-[10px] text-muted-foreground hover:text-foreground underline underline-offset-2"
          >
            ADD CREDIT →
          </button>
        </div>
        <div className="rounded-md border border-border bg-card p-4">
          <p className="font-mono text-[10px] uppercase tracking-wider text-muted-foreground">BURN RATE</p>
          <p className="font-mono text-2xl mt-2">{money(summary?.burnPerHour ?? 0)}<span className="text-sm text-muted-foreground">/hr</span></p>
          <p className="mt-2 font-mono text-[10px] text-muted-foreground">
            {summary?.activePods ?? 0} ACTIVE PODS
          </p>
        </div>
        <div className="rounded-md border border-border bg-card p-4">
          <p className="font-mono text-[10px] uppercase tracking-wider text-muted-foreground">TOTAL SPENT</p>
          <p className="font-mono text-2xl mt-2">{money(summary?.totalSpent ?? 0)}</p>
          <p className="mt-2 font-mono text-[10px] text-muted-foreground">
            INCL. {money(summary?.commissionPaid ?? 0)} PLATFORM COMMISSION
          </p>
        </div>
        <div className="rounded-md border border-border bg-card p-4">
          <p className="font-mono text-[10px] uppercase tracking-wider text-muted-foreground">PENDING USAGE</p>
          <p className="font-mono text-2xl mt-2">{money(summary?.pendingUsage ?? 0, 4)}</p>
          <p className="mt-2 font-mono text-[10px] text-muted-foreground">
            ACCRUES EVERY 5 SECONDS
          </p>
        </div>
      </div>

      <div className="grid lg:grid-cols-2 gap-3">
        <div className="rounded-md border border-border bg-card p-4">
          <div className="flex items-center justify-between mb-3">
            <p className="font-mono text-[10px] uppercase tracking-wider text-muted-foreground">RUNNING PODS</p>
            <button
              onClick={() => onNavigate("pods")}
              className="font-mono text-[10px] text-muted-foreground hover:text-foreground"
            >
              MANAGE →
            </button>
          </div>
          {running.length ? (
            <div className="space-y-2 max-h-56 overflow-y-auto nx-scroll">
              {running.map((p) => (
                <div key={p.id} className="flex items-center justify-between rounded-md border border-border px-3 py-2">
                  <div className="flex items-center gap-2 min-w-0">
                    <span className="h-1.5 w-1.5 rounded-full bg-[#a8e34c] nx-pip" />
                    <div className="min-w-0">
                      <p className="text-sm font-medium truncate">{p.name}</p>
                      <p className="font-mono text-[10px] text-muted-foreground">
                        {p.gpu.name} · {p.gpu.region}
                      </p>
                    </div>
                  </div>
                  <span className="font-mono text-xs text-[#a8e34c] shrink-0">{priceLabel(p.pricePerHour)}/hr</span>
                </div>
              ))}
            </div>
          ) : (
            <p className="font-mono text-xs text-muted-foreground py-6 text-center">
              NO RUNNING PODS
            </p>
          )}
        </div>

        <div className="rounded-md border border-border bg-card p-4">
          <div className="flex items-center justify-between mb-3">
            <p className="font-mono text-[10px] uppercase tracking-wider text-muted-foreground">RECENT ACTIVITY</p>
            <button
              onClick={() => onNavigate("billing")}
              className="font-mono text-[10px] text-muted-foreground hover:text-foreground"
            >
              ALL →
            </button>
          </div>
          {summary?.recentTransactions?.length ? (
            <div className="space-y-2 max-h-56 overflow-y-auto nx-scroll">
              {summary.recentTransactions.slice(0, 6).map((tx) => (
                <div key={tx.id} className="flex items-center justify-between font-mono text-xs px-1 py-1">
                  <span className="text-muted-foreground truncate max-w-[200px]">{tx.description || tx.type}</span>
                  <span className={tx.amount > 0 ? "text-[#61d9a8]" : tx.amount < 0 ? "text-[#f0b23e]" : "text-muted-foreground"}>
                    {tx.amount > 0 ? "+" : ""}
                    {money(tx.amount, 4)}
                  </span>
                </div>
              ))}
            </div>
          ) : (
            <p className="font-mono text-xs text-muted-foreground py-6 text-center">NO ACTIVITY YET</p>
          )}
        </div>
      </div>

      <div className="rounded-md border border-[#a8e34c]/25 bg-[#a8e34c]/[0.04] p-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <p className="font-mono text-[10px] uppercase tracking-wider text-[#a8e34c]">QUICK START</p>
            <p className="text-sm text-muted-foreground mt-1">
              Deploy an RTX 4090 from $0.89/hr — billed per second, stop anytime.
            </p>
          </div>
          <Button
            onClick={() => onNavigate("marketplace")}
            className="h-9 font-mono text-xs bg-primary text-primary-foreground hover:bg-primary/90"
          >
            Open marketplace
          </Button>
        </div>
      </div>
    </div>
  );
}

function SettingsTab({
  user,
  key_,
  rotateKey,
}: {
  user: SessionUser;
  key_: string;
  setKey: (k: string) => void;
  rotateKey: () => void;
}) {
  const [revealed, setRevealed] = useState(false);
  const [copied, setCopied] = useState(false);

  async function copyKey() {
    try {
      await navigator.clipboard.writeText(key_);
      setCopied(true);
      setTimeout(() => setCopied(false), 1500);
    } catch {
      toast({ title: "Copy failed", description: "Select and copy manually.", variant: "destructive" });
    }
  }

  return (
    <div className="space-y-5 max-w-2xl">
      <div>
        <p className="font-mono text-[11px] uppercase tracking-[0.18em] text-muted-foreground">{"// API & Access"}</p>
        <h2 className="text-xl font-semibold tracking-tight mt-1">Programmatic access</h2>
      </div>

      <div className="rounded-md border border-border bg-card p-4 space-y-3">
        <Label className="font-mono text-[11px] uppercase tracking-wider text-muted-foreground">API key</Label>
        <div className="flex gap-2">
          <Input
            readOnly
            value={revealed ? key_ : `${key_.slice(0, 12)}${"•".repeat(20)}`}
            className="h-9 font-mono text-xs"
            aria-label="API key"
          />
          <Button variant="outline" size="sm" className="h-9 font-mono text-xs" onClick={() => setRevealed((v) => !v)}>
            {revealed ? "Hide" : "Reveal"}
          </Button>
          <Button variant="outline" size="sm" className="h-9 font-mono text-xs" onClick={copyKey}>
            {copied ? "Copied" : "Copy"}
          </Button>
        </div>
        <Button
          variant="outline"
          size="sm"
          className="h-9 font-mono text-xs hover:border-[#f0b23e] hover:text-[#f0b23e]"
          onClick={rotateKey}
        >
          Rotate key
        </Button>
        <p className="font-mono text-[10px] text-muted-foreground">
          Rotating invalidates the previous key immediately.
        </p>
      </div>

      <div className="rounded-md border border-border bg-card p-4">
        <p className="font-mono text-[10px] uppercase tracking-wider text-muted-foreground mb-3">REST ENDPOINT</p>
        <pre className="rounded-md bg-muted/60 p-3 font-mono text-[11px] overflow-x-auto nx-scroll">
{`curl -X POST https://api.nexara.io/v1/pods \\
  -H "Authorization: Bearer ${revealed ? key_ : "nx_live_••••••••••••"}" \\
  -H "Content-Type: application/json" \\
  -d '{"gpu":"rtx_4090","region":"us-ga-2","image":"nexara/base:cuda12.4"}'`}
        </pre>
      </div>

      <div className="rounded-md border border-border bg-card p-4">
        <p className="font-mono text-[10px] uppercase tracking-wider text-muted-foreground mb-3">ACCOUNT</p>
        <dl className="grid sm:grid-cols-2 gap-x-6 gap-y-2 font-mono text-xs">
          <div className="flex justify-between sm:block">
            <dt className="text-muted-foreground">EMAIL</dt>
            <dd>{user.email}</dd>
          </div>
          <div className="flex justify-between sm:block">
            <dt className="text-muted-foreground">ROLE</dt>
            <dd>{user.role}</dd>
          </div>
        </dl>
      </div>
    </div>
  );
}
