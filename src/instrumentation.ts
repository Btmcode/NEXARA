export async function register() {
  if (process.env.NEXT_RUNTIME === "nodejs") {
    const { startMetering } = await import("@/lib/metering");
    startMetering();
  }
}
