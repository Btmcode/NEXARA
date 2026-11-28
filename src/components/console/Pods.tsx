"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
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
import { apiFetch, money, priceLabel, statusDot, type Pod } from "@/lib/client";
import { toast } from "@/hooks/use-toast";

export default function Pods({ onChanged }: { onChanged: () => void }) {
  const [pods, setPods] = useState<Pod[]>([]);
  const [loading, setLoading] = useState(true);
  const [terminateTarget, setTerminateTarget] = useState<Pod | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);
  const tickRef = useRef(0);
  const [, setForce] = useState(0);

  const load = useCallback(async () => {
    const res = await apiFetch<{ pods: Pod[] }>("/api/pods");
    if (res.ok && res.data) {
      setPods(res.data.pods);
    }
    setLoading(false);
  }, []);

  useEffect(() => {
    load();
    const interval = setInterval(load, 15000);
    return () => clearInterval(interval);
  }, [load]);

  useEffect(() => {
    const t = setInterval(() => {
      tickRef.current += 1;
      setForce(tickRef.current);
    }, 1000);
    return () => clearInterval(t);
  }, []);

  async function act(pod: Pod, action: "stop" | "start" | "terminate") {
    setBusyId(pod.id);
    const res = await apiFetch(`/api/pods/${pod.id}${action === "terminate" ? "" : `/${action}`}`, {
      method: action === "terminate" ? "DELETE" : "POST",
    });
    setBusyId(null);
    if (res.ok) {
      toast({
        title:
          action === "stop"
            ? "Pod stopped"
            : action === "start"
              ? "Pod starting"
              : "Pod terminated",
        description:
          action === "terminate"
            ? `Final charges for ${pod.name} have been posted.`
            : `${pod.name} is now ${action === "stop" ? "stopped" : "running"}.`,
      });
      setTerminateTarget(null);
      await load();
      onChanged();
    } else {
      toast({ title: "Action failed", description: res.error, variant: "destructive" });
    }
  }

  function liveSeconds(pod: Pod): number {
    if (pod.status !== "RUNNING") return 0;
    return Math.floor((Date.now() - new Date(pod.startedAt).getTime()) / 1000);
  }

  return (
    <div className="space-y-4">
      <div className="flex items-end justify-between gap-3">
        <div>
          <p className="font-mono text-[11px] uppercase tracking-[0.18em] text-muted-foreground">
            {"// Pods"}
          </p>
          <h2 className="text-xl font-semibold tracking-tight mt-1">Your instances</h2>
        </div>
        <div className="font-mono text-xs text-muted-foreground">
          {pods.filter((p) => p.status === "RUNNING").length} RUNNING / {pods.length} TOTAL
        </div>
      </div>

      <div className="rounded-md border border-border bg-card max-h-[560px] overflow-y-auto nx-scroll">
        <Table>
          <TableHeader className="sticky top-0 bg-card z-10">
            <TableRow className="hover:bg-transparent border-border">
              <TableHead className="font-mono text-[10px] uppercase tracking-wider">Pod</TableHead>
              <TableHead className="font-mono text-[10px] uppercase tracking-wider">GPU</TableHead>
              <TableHead className="font-mono text-[10px] uppercase tracking-wider hidden lg:table-cell">Region</TableHead>
              <TableHead className="font-mono text-[10px] uppercase tracking-wider">Status</TableHead>
              <TableHead className="font-mono text-[10px] uppercase tracking-wider hidden md:table-cell">Uptime</TableHead>
              <TableHead className="font-mono text-[10px] uppercase tracking-wider text-right">Cost</TableHead>
              <TableHead className="w-[210px] text-right" />
            </TableRow>
          </TableHeader>
          <TableBody>
            {loading && !pods.length ? (
              Array.from({ length: 3 }).map((_, i) => (
                <TableRow key={`sk-${i}`} className="border-border">
                  <TableCell colSpan={7} className="py-3">
                    <div className="h-4 w-full rounded nx-shimmer" />
                  </TableCell>
                </TableRow>
              ))
            ) : !pods.length ? (
              <TableRow className="border-border">
                <TableCell colSpan={7} className="py-12 text-center">
                  <p className="font-mono text-xs text-muted-foreground">
                    NO ACTIVE PODS — DEPLOY A GPU FROM THE MARKETPLACE
                  </p>
                </TableCell>
              </TableRow>
            ) : (
              pods.map((p) => {
                const secs = liveSeconds(p);
                const live = p.status === "RUNNING";
                return (
                  <TableRow key={p.id} className="border-border hover:bg-muted/40">
                    <TableCell>
                      <div className="font-medium text-sm">{p.name}</div>
                      <div className="font-mono text-[10px] text-muted-foreground truncate max-w-[180px]">
                        {p.image}
                      </div>
                    </TableCell>
                    <TableCell>
                      <div className="font-mono text-sm">{p.gpu.name}</div>
                      <div className="font-mono text-[10px] text-muted-foreground">
                        {p.gpu.vram}GB · {p.gpu.cloudType}
                      </div>
                    </TableCell>
                    <TableCell className="font-mono text-xs hidden lg:table-cell">{p.gpu.region}</TableCell>
                    <TableCell>
                      <span className="inline-flex items-center gap-1.5 font-mono text-[11px]">
                        <span className={`h-1.5 w-1.5 rounded-full ${statusDot(p.status)} ${live ? "nx-pip" : ""}`} />
                        {p.status}
                      </span>
                    </TableCell>
                    <TableCell className="font-mono text-xs text-muted-foreground hidden md:table-cell">
                      {live ? formatUptime(secs) : "—"}
                    </TableCell>
                    <TableCell className="text-right font-mono text-sm">
                      <div className="font-semibold">{money(p.accruedCost, 4)}</div>
                      <div className="text-[10px] text-muted-foreground">
                        {live ? `${priceLabel(p.pricePerHour)}/hr` : "billed"}
                      </div>
                    </TableCell>
                    <TableCell className="text-right">
                      <div className="inline-flex gap-1.5">
                        {live ? (
                          <Button
                            size="sm"
                            variant="outline"
                            className="h-8 font-mono text-[11px]"
                            onClick={() => act(p, "stop")}
                            disabled={busyId === p.id}
                          >
                            Stop
                          </Button>
                        ) : (
                          <Button
                            size="sm"
                            variant="outline"
                            className="h-8 font-mono text-[11px] hover:border-[#a8e34c] hover:text-[#a8e34c]"
                            onClick={() => act(p, "start")}
                            disabled={busyId === p.id}
                          >
                            Start
                          </Button>
                        )}
                        <Button
                          size="sm"
                          variant="outline"
                          className="h-8 font-mono text-[11px] hover:border-[#e46a6a] hover:text-[#e46a6a]"
                          onClick={() => setTerminateTarget(p)}
                          disabled={busyId === p.id}
                        >
                          Kill
                        </Button>
                      </div>
                    </TableCell>
                  </TableRow>
                );
              })
            )}
          </TableBody>
        </Table>
      </div>

      <AlertDialog open={!!terminateTarget} onOpenChange={(open) => !open && setTerminateTarget(null)}>
        <AlertDialogContent className="bg-card border-border">
          <AlertDialogHeader>
            <AlertDialogTitle className="tracking-tight">Terminate {terminateTarget?.name}?</AlertDialogTitle>
            <AlertDialogDescription className="text-sm text-muted-foreground">
              All accrued charges are final and billed immediately. Container disk contents will be erased.
              This cannot be undone.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel className="font-mono text-xs">Cancel</AlertDialogCancel>
            <AlertDialogAction
              className="bg-[#e46a6a] text-white hover:bg-[#e46a6a]/90 font-mono text-xs"
              onClick={() => terminateTarget && act(terminateTarget, "terminate")}
            >
              Terminate
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}

function formatUptime(seconds: number): string {
  if (seconds < 60) return `${seconds}s`;
  if (seconds < 3600) return `${Math.floor(seconds / 60)}m ${seconds % 60}s`;
  const h = Math.floor(seconds / 3600);
  const m = Math.floor((seconds % 3600) / 60);
  return `${h}h ${m}m`;
}
