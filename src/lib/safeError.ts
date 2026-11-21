/**
 * Error text that is safe to put in logs. Some runtime errors echo the offending request header
 * (e.g. "Headers.append: Bearer <your token>"), so redact anything credential-shaped.
 */
export function safeError(e: unknown): string {
  const raw = e instanceof Error ? e.message : String(e ?? "unknown");
  return raw
    .replace(/Bearer\s+\S+/gi, "Bearer [redacted]")
    .replace(/[A-Za-z0-9_\-\.]{28,}/g, "[redacted]")
    .slice(0, 160);
}
