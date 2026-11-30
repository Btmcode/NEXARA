import { NextRequest, NextResponse } from "next/server";

// Network proxy (formerly "middleware") running on every request path.
// Origin check on state-changing requests (DEC-014): cross-site browser
// requests always carry an Origin header; API clients (curl, server-to-server)
// do not, so their requests pass through. GET/HEAD/OPTIONS are untouched.
const MUTATING_METHODS = new Set(["POST", "PATCH", "PUT", "DELETE"]);

export default function proxy(req: NextRequest) {
  if (!MUTATING_METHODS.has(req.method)) return NextResponse.next();

  const origin = req.headers.get("origin");
  if (!origin) return NextResponse.next();

  let originHost = "";
  let originHostname = "";
  try {
    const parsed = new URL(origin);
    originHost = parsed.host;
    originHostname = parsed.hostname;
  } catch {
    return NextResponse.json({ ok: false, error: "Cross-origin request rejected" }, { status: 403 });
  }

  const host = req.headers.get("host") ?? "";
  const forwardedHost = req.headers.get("x-forwarded-host") ?? "";
  if (
    originHost === host ||
    originHost === forwardedHost ||
    originHostname.endsWith(".space-z.ai")
  ) {
    return NextResponse.next();
  }

  return NextResponse.json({ ok: false, error: "Cross-origin request rejected" }, { status: 403 });
}

export const config = {
  matcher: ["/((?!_next/static|_next/image|favicon.ico|logo.svg).*)"],
};
