"use client";

import { useCallback, useEffect, useState } from "react";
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
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { apiFetch, dateLabel, money, type BillingSummary, type Transaction } from "@/lib/client";
import { useI18n } from "@/components/i18n/language-provider";
import { fmt, labelFor } from "@/lib/i18n";
import { toast } from "@/hooks/use-toast";

export default function Billing({
  summary,
  onChanged,
}: {
  summary: BillingSummary | null;
  onChanged: () => void;
}) {
  const { t, tError } = useI18n();
  const [txs, setTxs] = useState<Transaction[]>([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const [typeFilter, setTypeFilter] = useState("ALL");
  const [topupOpen, setTopupOpen] = useState(false);
  const [topupAmount, setTopupAmount] = useState("25");
  const [toppingUp, setToppingUp] = useState(false);

  const loadTxs = useCallback(async () => {
    const params = new URLSearchParams({ page: String(page) });
    if (typeFilter !== "ALL") params.set("type", typeFilter);
    const res = await apiFetch<{ transactions: Transaction[]; total: number }>(
      `/api/billing/transactions?${params.toString()}`
    );
    if (res.ok && res.data) {
      setTxs(res.data.transactions);
      setTotal(res.data.total);
    }
  }, [page, typeFilter]);

  useEffect(() => {
    const t = setTimeout(loadTxs, 0);
    return () => clearTimeout(t);
  }, [loadTxs]);

  async function submitTopup() {
    const amount = Number(topupAmount);
    if (!amount || amount < 5) {
      toast({ title: t.console.billing.toasts.invalidAmount, description: t.console.billing.toasts.invalidAmountDesc, variant: "destructive" });
      return;
    }
    setToppingUp(true);
    const res = await apiFetch<{ balance: number }>("/api/billing/topup", {
      method: "POST",
      body: JSON.stringify({ amount }),
    });
    setToppingUp(false);
    if (res.ok) {
      toast({ title: t.console.billing.toasts.depositComplete, description: fmt(t.console.billing.toasts.depositDesc, { amount: `$${amount.toFixed(2)}` }) });
      setTopupOpen(false);
      onChanged();
      loadTxs();
    } else {
      toast({ title: t.console.billing.toasts.topupFailed, description: res.error ? tError(res.error) : undefined, variant: "destructive" });
    }
  }

  const pages = Math.ceil(total / 20);

  return (
    <div className="space-y-5">
      <div className="flex items-end justify-between gap-3">
        <div>
          <p className="font-mono text-[11px] uppercase tracking-[0.18em] text-muted-foreground">
            {t.console.billing.eyebrow}
          </p>
          <h2 className="text-xl font-semibold tracking-tight mt-1">{t.console.billing.title}</h2>
        </div>
        <Button
          onClick={() => setTopupOpen(true)}
          className="h-9 font-mono text-xs bg-primary text-primary-foreground hover:bg-primary/90"
        >
          {t.console.billing.addCredit}
        </Button>
      </div>

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        {[
          { label: t.console.billing.tiles.currentBalance, value: money(summary?.balance ?? 0), accent: true },
          { label: t.console.billing.tiles.burnRate, value: `${money(summary?.burnPerHour ?? 0)}${t.common.perHour}` },
          { label: t.console.billing.tiles.totalSpent, value: money(summary?.totalSpent ?? 0) },
          { label: t.console.billing.tiles.totalDeposited, value: money(summary?.totalDeposited ?? 0) },
        ].map((tile) => (
          <div key={tile.label} className="rounded-md border border-border bg-card p-4">
            <p className="font-mono text-[10px] uppercase tracking-wider text-muted-foreground">{tile.label}</p>
            <p className={`font-mono text-2xl mt-2 ${tile.accent ? "text-[#a8e34c]" : ""}`}>
              {tile.value}
            </p>
          </div>
        ))}
      </div>

      <div className="rounded-md border border-border bg-card">
        <div className="flex flex-wrap items-center gap-1.5 p-3 border-b border-border" role="group" aria-label={t.console.billing.filterAria}>
          {["ALL", "TOPUP", "USAGE", "ADJUSTMENT"].map((txType) => (
            <button
              key={txType}
              onClick={() => {
                setTypeFilter(txType);
                setPage(1);
              }}
              className={`h-7 px-2.5 rounded font-mono text-[11px] uppercase tracking-wider transition-colors ${
                typeFilter === txType
                  ? "bg-primary text-primary-foreground"
                  : "text-muted-foreground hover:text-foreground hover:bg-muted"
              }`}
            >
              {txType === "ALL" ? t.common.filterAll : labelFor(t.common.txType, txType)}
            </button>
          ))}
        </div>
        <Table>
          <TableHeader>
            <TableRow className="hover:bg-transparent border-border">
              <TableHead className="font-mono text-[10px] uppercase tracking-wider">{t.console.billing.headers.time}</TableHead>
              <TableHead className="font-mono text-[10px] uppercase tracking-wider">{t.console.billing.headers.type}</TableHead>
              <TableHead className="font-mono text-[10px] uppercase tracking-wider hidden md:table-cell">{t.console.billing.headers.description}</TableHead>
              <TableHead className="font-mono text-[10px] uppercase tracking-wider text-right">{t.console.billing.headers.amount}</TableHead>
              <TableHead className="font-mono text-[10px] uppercase tracking-wider text-right hidden sm:table-cell">{t.console.billing.headers.balance}</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {txs.map((tx) => (
              <TableRow key={tx.id} className="border-border hover:bg-muted/40">
                <TableCell className="font-mono text-xs text-muted-foreground">{dateLabel(tx.createdAt)}</TableCell>
                <TableCell>
                  <span
                    className={`font-mono text-[11px] ${
                      tx.type === "TOPUP"
                        ? "text-[#61d9a8]"
                        : tx.type === "USAGE"
                          ? "text-[#f0b23e]"
                          : "text-muted-foreground"
                    }`}
                  >
                    {labelFor(t.common.txType, tx.type)}
                  </span>
                </TableCell>
                <TableCell className="text-xs text-muted-foreground hidden md:table-cell max-w-[280px] truncate">
                  {tx.description}
                </TableCell>
                <TableCell
                  className={`text-right font-mono text-sm ${
                    tx.amount > 0 ? "text-[#61d9a8]" : tx.amount < 0 ? "text-[#f0b23e]" : "text-muted-foreground"
                  }`}
                >
                  {tx.amount > 0 ? "+" : ""}
                  {money(tx.amount, 4)}
                </TableCell>
                <TableCell className="text-right font-mono text-xs text-muted-foreground hidden sm:table-cell">
                  {money(tx.balanceAfter, 2)}
                </TableCell>
              </TableRow>
            ))}
            {!txs.length && (
              <TableRow className="border-border">
                <TableCell colSpan={5} className="py-10 text-center font-mono text-xs text-muted-foreground">
                  {t.console.billing.empty}
                </TableCell>
              </TableRow>
            )}
          </TableBody>
        </Table>
        {pages > 1 && (
          <div className="flex items-center justify-between p-3 border-t border-border">
            <span className="font-mono text-[10px] text-muted-foreground">
              {fmt(t.console.billing.pageInfo, { page, pages, total })}
            </span>
            <div className="flex gap-1.5">
              <Button
                size="sm"
                variant="outline"
                className="h-7 font-mono text-[11px]"
                onClick={() => setPage((p) => Math.max(1, p - 1))}
                disabled={page <= 1}
              >
                {t.common.prev}
              </Button>
              <Button
                size="sm"
                variant="outline"
                className="h-7 font-mono text-[11px]"
                onClick={() => setPage((p) => Math.min(pages, p + 1))}
                disabled={page >= pages}
              >
                {t.common.next}
              </Button>
            </div>
          </div>
        )}
      </div>

      <Dialog open={topupOpen} onOpenChange={setTopupOpen}>
        <DialogContent className="bg-card border-border sm:max-w-sm">
          <DialogHeader>
            <DialogTitle className="tracking-tight">{t.console.billing.dialog.title}</DialogTitle>
            <DialogDescription className="text-xs text-muted-foreground">
              {t.console.billing.dialog.description}
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-3 py-1">
            <div className="space-y-1.5">
              <Label htmlFor="topup-amount" className="font-mono text-[11px] uppercase tracking-wider text-muted-foreground">
                {t.console.billing.dialog.amount}
              </Label>
              <Input
                id="topup-amount"
                type="number"
                min={5}
                max={10000}
                value={topupAmount}
                onChange={(e) => setTopupAmount(e.target.value)}
                className="h-9 font-mono text-sm"
              />
            </div>
            <div className="flex gap-1.5" role="group" aria-label={t.console.billing.dialog.quickAmountsAria}>
              {[25, 50, 100, 250].map((v) => (
                <button
                  key={v}
                  onClick={() => setTopupAmount(String(v))}
                  className={`h-7 px-2.5 rounded border font-mono text-[11px] transition-colors ${
                    topupAmount === String(v)
                      ? "border-[#a8e34c] text-[#a8e34c]"
                      : "border-border text-muted-foreground hover:text-foreground"
                  }`}
                >
                  ${v}
                </button>
              ))}
            </div>
          </div>
          <DialogFooter>
            <Button variant="ghost" onClick={() => setTopupOpen(false)} className="font-mono text-xs">
              {t.common.cancel}
            </Button>
            <Button
              onClick={submitTopup}
              disabled={toppingUp}
              className="font-mono text-xs bg-primary text-primary-foreground hover:bg-primary/90"
            >
              {toppingUp ? t.console.billing.dialog.processing : t.console.billing.dialog.confirm}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
