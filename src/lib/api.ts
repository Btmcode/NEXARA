import { NextResponse } from "next/server";
import { ZodError } from "zod";
import { AuthError } from "@/lib/auth";

export function apiOk<T>(data: T, init?: number) {
  return NextResponse.json({ ok: true, data }, { status: init ?? 200 });
}

export function apiFail(message: string, status = 400, extra?: Record<string, unknown>) {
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
