import "server-only";
import { createHash } from "node:crypto";
import { createAdminClient } from "@/lib/supabase/admin";
import { decrypt } from "@/lib/crypto";

const cache = new Map<string, { value: string | null; at: number }>();
const TTL_MS = 60_000;

/** Env values pasted into dashboards often carry stray quotes/whitespace. */
export const cleanSecret = (v?: string | null) => (v ?? "").replace(/\s+/g, "").replace(/^['"]+|['"]+$/g, "");

/** Reads an encrypted secret from the app_secrets table (cached 60s). null if absent or undecryptable. */
export async function getStoredSecret(key: string): Promise<string | null> {
  const hit = cache.get(key);
  if (hit && Date.now() - hit.at < TTL_MS) return hit.value;
  let value: string | null = null;
  try {
    const { data } = await createAdminClient().from("app_secrets").select("value").eq("key", key).maybeSingle();
    if (data?.value) value = cleanSecret(decrypt(data.value));
  } catch {
    value = null; // table missing / wrong encryption key: fall back to env
  }
  cache.set(key, { value, at: Date.now() });
  return value;
}

/** Stored secret first, then the environment variable. */
export async function getSecret(key: string): Promise<{ value: string; source: "db" | "env" | "none" }> {
  const stored = await getStoredSecret(key);
  if (stored) return { value: stored, source: "db" };
  const env = cleanSecret(process.env[key]);
  return { value: env, source: env ? "env" : "none" };
}

/** Short non-reversible fingerprint, to compare keys between machines without revealing them. */
export const fingerprint = (v: string) => createHash("sha256").update(v).digest("hex").slice(0, 6);
