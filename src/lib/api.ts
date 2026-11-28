import { NextResponse } from "next/server";
import { ZodError } from "zod";
import { AuthError } from "@/lib/auth";

function jsonSafe(value: unknown): unknown {
  if (typeof value === "bigint") return value.toString();
  if (value instanceof Date) return value;
  if (Array.isArray(value)) return value.map(jsonSafe);
  if (value && typeof value === "object") {
    const out: Record<string, unknown> = {};
    for (const [k, v] of Object.entries(value as Record<string, unknown>)) {
      out[k] = jsonSafe(v);
    }
    return out;
  }
  return value;
}

export function apiOk<T>(data: T, init?: number) {
  return NextResponse.json({ ok: true, data: jsonSafe(data) }, { status: init ?? 200 });
}

export function apiFail(
  message: string,
  status = 400,
  extra?: Record<string, unknown>
) {
  return NextResponse.json({ ok: false, error: message, ...extra }, { status });
}

export async function handleRoute(
  fn: () => Promise<NextResponse>
): Promise<NextResponse> {
  try {
    return await fn();
  } catch (err) {
    if (err instanceof AuthError) {
      return apiFail(err.message, err.status);
    }
    if (err instanceof ZodError) {
      return apiFail(err.issues[0]?.message || "Invalid input", 422);
    }
    console.error("[api] unhandled:", err);
    return apiFail("Internal server error", 500);
  }
}
