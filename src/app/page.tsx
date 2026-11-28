"use client";

import { useCallback, useEffect, useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { apiFetch, type SessionUser } from "@/lib/client";
import LandingPage from "@/components/landing/LandingPage";
import ConsoleApp from "@/components/console/ConsoleApp";
import AdminApp from "@/components/admin/AdminApp";
import { toast } from "@/hooks/use-toast";

type View = "landing" | "auth" | "console" | "admin";

export default function Home() {
  const [booting, setBooting] = useState(true);
  const [user, setUser] = useState<SessionUser | null>(null);
  const [view, setView] = useState<View>("landing");
  const [authMode, setAuthMode] = useState<"login" | "register">("login");

  useEffect(() => {
    let mounted = true;
    (async () => {
      const res = await apiFetch<{ user: SessionUser | null }>("/api/auth/me");
      if (mounted && res.ok && res.data?.user) {
        setUser(res.data.user);
        setView(res.data.user.role === "ADMIN" ? "admin" : "console");
      }
      if (mounted) setBooting(false);
    })();
    return () => {
      mounted = false;
    };
  }, []);

  const refreshUser = useCallback(async () => {
    const res = await apiFetch<{ user: SessionUser | null }>("/api/auth/me");
    if (res.ok && res.data?.user) setUser(res.data.user);
  }, []);

  async function logout() {
    await apiFetch("/api/auth/logout", { method: "POST" });
    setUser(null);
    setView("landing");
    toast({ title: "Signed out", description: "Your session has been closed." });
  }

  if (booting) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-background">
        <div className="flex items-center gap-3 font-mono text-xs text-muted-foreground">
          <span className="h-2 w-2 rounded-full bg-[#a8e34c] nx-pip" />
          CONNECTING TO NEXARA CONTROL PLANE...
        </div>
      </div>
    );
  }

  if (view === "auth") {
    return (
      <AuthView
        mode={authMode}
        onMode={setAuthMode}
        onAuthed={(u) => {
          setUser(u);
          setView(u.role === "ADMIN" ? "admin" : "console");
        }}
        onBack={() => setView("landing")}
      />
    );
  }

  if (view === "console" && user) {
    return (
      <ConsoleApp
        user={user}
        onLogout={logout}
        onRefreshUser={refreshUser}
        onGoAdmin={user.role === "ADMIN" ? () => setView("admin") : undefined}
      />
    );
  }

  if (view === "admin" && user && user.role === "ADMIN") {
    return <AdminApp user={user} onLogout={logout} onExit={() => setView("console")} />;
  }

  return (
    <LandingPage
      onGetStarted={() => {
        if (user) {
          setView("console");
        } else {
          setAuthMode("register");
          setView("auth");
        }
      }}
      onSignIn={() => {
        setAuthMode("login");
        setView("auth");
      }}
    />
  );
}

function AuthView({
  mode,
  onMode,
  onAuthed,
  onBack,
}: {
  mode: "login" | "register";
  onMode: (m: "login" | "register") => void;
  onAuthed: (u: SessionUser) => void;
  onBack: () => void;
}) {
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setError("");
    setBusy(true);
    const endpoint = mode === "login" ? "/api/auth/login" : "/api/auth/register";
    const body = mode === "login" ? { email, password } : { name, email, password };
    const res = await apiFetch<{ user: SessionUser }>(endpoint, {
      method: "POST",
      body: JSON.stringify(body),
    });
    setBusy(false);
    if (res.ok && res.data?.user) {
      onAuthed(res.data.user);
    } else {
      setError(res.error || "Authentication failed");
    }
  }

  return (
    <div className="min-h-screen flex flex-col bg-background nx-grid-bg">
      <header className="border-b border-border">
        <div className="flex h-14 items-center px-4 lg:px-6">
          <button onClick={onBack} className="flex items-center gap-2.5" aria-label="Back to home">
            <span className="inline-flex h-6 w-6 items-center justify-center rounded-sm bg-primary text-primary-foreground">
              <svg width="12" height="12" viewBox="0 0 12 12" fill="none" aria-hidden="true">
                <path d="M7 1 2.5 6.5H5.5L5 11l4.5-5.5H6.5L7 1Z" fill="currentColor" />
              </svg>
            </span>
            <span className="font-mono text-sm font-semibold tracking-[0.22em]">NEXARA</span>
          </button>
        </div>
      </header>

      <main className="flex-1 flex items-center justify-center px-4 py-10">
        <div className="w-full max-w-sm">
          <div className="rounded-md border border-border bg-card p-6">
            <p className="font-mono text-[11px] uppercase tracking-[0.18em] text-muted-foreground">
              {mode === "login" ? "// Operator access" : "// Create account"}
            </p>
            <h1 className="text-lg font-semibold tracking-tight mt-1.5">
              {mode === "login" ? "Sign in to Nexara" : "Deploy your first GPU"}
            </h1>

            <form onSubmit={submit} className="mt-5 space-y-3.5">
              {mode === "register" && (
                <div className="space-y-1.5">
                  <Label htmlFor="auth-name" className="font-mono text-[11px] uppercase tracking-wider text-muted-foreground">
                    Name
                  </Label>
                  <Input
                    id="auth-name"
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    required
                    minLength={2}
                    className="h-10 font-mono text-sm"
                    autoComplete="name"
                  />
                </div>
              )}
              <div className="space-y-1.5">
                <Label htmlFor="auth-email" className="font-mono text-[11px] uppercase tracking-wider text-muted-foreground">
                  Email
                </Label>
                <Input
                  id="auth-email"
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  required
                  className="h-10 font-mono text-sm"
                  autoComplete="email"
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="auth-password" className="font-mono text-[11px] uppercase tracking-wider text-muted-foreground">
                  Password
                </Label>
                <Input
                  id="auth-password"
                  type="password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  required
                  className="h-10 font-mono text-sm"
                  autoComplete={mode === "login" ? "current-password" : "new-password"}
                />
                {mode === "register" && (
                  <p className="font-mono text-[10px] text-muted-foreground">
                    MIN 8 CHARS · 1 UPPERCASE · 1 LOWERCASE · 1 DIGIT
                  </p>
                )}
              </div>

              {error && (
                <p className="rounded-md border border-[#e46a6a]/40 bg-[#e46a6a]/10 px-3 py-2 font-mono text-xs text-[#e46a6a]" role="alert">
                  {error}
                </p>
              )}

              <Button
                type="submit"
                disabled={busy}
                className="w-full h-10 font-mono text-xs bg-primary text-primary-foreground hover:bg-primary/90"
              >
                {busy ? "Authenticating..." : mode === "login" ? "Sign in" : "Create account"}
              </Button>
            </form>

            <p className="mt-4 text-center font-mono text-[11px] text-muted-foreground">
              {mode === "login" ? "No account yet?" : "Already registered?"}{" "}
              <button
                onClick={() => {
                  setError("");
                  onMode(mode === "login" ? "register" : "login");
                }}
                className="text-[#a8e34c] hover:underline underline-offset-2"
              >
                {mode === "login" ? "Register" : "Sign in"}
              </button>
            </p>
          </div>

          <p className="mt-4 text-center font-mono text-[10px] text-muted-foreground">
            SANDBOX ENVIRONMENT · SESSIONS ARE HMAC-SIGNED · PASSWORDS SCRYPT-HASHED
          </p>
        </div>
      </main>

      <footer className="border-t border-border mt-auto">
        <div className="flex items-center justify-between px-4 lg:px-6 h-11 font-mono text-[10px] text-muted-foreground">
          <span>© 2025 NEXARA SYSTEMS LTD.</span>
          <span className="inline-flex items-center gap-1.5">
            <span className="h-1.5 w-1.5 rounded-full bg-[#a8e34c] nx-pip" />
            ALL SYSTEMS OPERATIONAL
          </span>
        </div>
      </footer>
    </div>
  );
}
