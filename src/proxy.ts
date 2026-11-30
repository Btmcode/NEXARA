import { NextRequest, NextResponse } from "next/server";

// Network proxy (formerly "middleware") running on every request path.
// Origin check on state-changing requests (DEC-014): cross-site browser
// requests always carry an Origin header; API clients (curl, server-to-server)
// do not, so their requests pass through. GET/HEAD/OPTIONS are untouched.
const MUTATING_METHODS = new Set(["POST", "PATCH", "PUT", "DELETE"]);

// Security response headers applied to every outgoing response (DEC-018).
// Dev-safe directives; production hardening switches to nonce-based CSP (DEC-018).
const CSP_HEADER =
  "default-src 'self'; script-src 'self' 'unsafe-inline' 'unsafe-eval'; " +
  "style-src 'self' 'unsafe-inline'; img-src 'self' data: blob:; " +
  "font-src 'self' data:; connect-src 'self'; frame-ancestors 'none'; " +
  "base-uri 'self'; form-action 'self'; object-src 'none'";

function applySecurityHeaders(res: NextResponse): NextResponse {
  res.headers.set("Content-Security-Policy", CSP_HEADER);
  // TLS terminates at the edge gateway; HSTS forces browsers onto HTTPS.
  res.headers.set("Strict-Transport-Security", "max-age=63072000; includeSubDomains");
  res.headers.set("X-Content-Type-Options", "nosniff");
  res.headers.set("X-Frame-Options", "DENY");
  res.headers.set("Referrer-Policy", "strict-origin-when-cross-origin");
  res.headers.set("Permissions-Policy", "camera=(), microphone=(), geolocation=()");
  return res;
}

export default function proxy(req: NextRequest) {
  if (!MUTATING_METHODS.has(req.method)) {
    return applySecurityHeaders(NextResponse.next());
  }

  const origin = req.headers.get("origin");
  if (!origin) return applySecurityHeaders(NextResponse.next());

  let originHost = "";
  let originHostname = "";
  try {
    const parsed = new URL(origin);
    originHost = parsed.host;
    originHostname = parsed.hostname;
  } catch {
    return applySecurityHeaders(
      NextResponse.json({ ok: false, error: "Cross-origin request rejected" }, { status: 403 })
    );
  }

  const host = req.headers.get("host") ?? "";
  const forwardedHost = req.headers.get("x-forwarded-host") ?? "";
  if (
    originHost === host ||
    originHost === forwardedHost ||
    originHostname.endsWith(".space-z.ai")
  ) {
    return applySecurityHeaders(NextResponse.next());
  }

  return applySecurityHeaders(
    NextResponse.json({ ok: false, error: "Cross-origin request rejected" }, { status: 403 })
  );
}

export const config = {
  matcher: ["/((?!_next/static|_next/image|favicon.ico|logo.svg).*)"],
};
