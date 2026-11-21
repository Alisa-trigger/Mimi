import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import { decrypt } from "@/lib/crypto";

export const GOOGLE_SCOPES = [
  "https://www.googleapis.com/auth/tasks",
  "https://www.googleapis.com/auth/calendar.events",
];

/** Exchanges the stored (encrypted) refresh token for a short-lived access token. */
export async function getAccessToken(db: SupabaseClient, userId: string): Promise<string | null> {
  const { data } = await db.from("integrations").select("google_refresh_token_enc").eq("user_id", userId).maybeSingle();
  if (!data?.google_refresh_token_enc) return null;

  const res = await fetch("https://oauth2.googleapis.com/token", {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({
      client_id: process.env.GOOGLE_CLIENT_ID ?? "",
      client_secret: process.env.GOOGLE_CLIENT_SECRET ?? "",
      refresh_token: decrypt(data.google_refresh_token_enc),
      grant_type: "refresh_token",
    }),
    signal: AbortSignal.timeout(10000),
  });
  if (res.status === 400 || res.status === 401) {
    // Revoked/expired: forget the token so the UI shows "Connect" again.
    await db.from("integrations").update({ google_refresh_token_enc: null }).eq("user_id", userId);
    return null;
  }
  if (!res.ok) return null;
  return ((await res.json()) as { access_token?: string }).access_token ?? null;
}

export async function gfetch(token: string, url: string, method: string, body?: unknown) {
  return fetch(url, {
    method,
    headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" },
    body: body ? JSON.stringify(body) : undefined,
    signal: AbortSignal.timeout(10000),
  });
}
