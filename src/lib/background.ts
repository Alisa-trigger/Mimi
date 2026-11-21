import { after } from "next/server";

/** Run best-effort work after the response when possible; otherwise fire-and-forget. */
export function background(fn: () => Promise<unknown>) {
  const safe = () => fn().catch((e) => console.error("background task failed:", e instanceof Error ? e.message : "unknown"));
  try {
    after(safe);
  } catch {
    void safe();
  }
}
