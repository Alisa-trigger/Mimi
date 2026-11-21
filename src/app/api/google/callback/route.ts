import { NextResponse } from "next/server";
import { cookies } from "next/headers";
import { getUserId } from "@/lib/auth";
import { createAdminClient } from "@/lib/supabase/admin";
import { encrypt } from "@/lib/crypto";

export async function GET(request: Request) {
  const u = new URL(request.url);
  const back = (q: string) => NextResponse.redirect(`${u.origin}/settings?google=${q}`);

  const userId = await getUserId();
  const state = u.searchParams.get("state");
  const code = u.searchParams.get("code");
  const saved = (await cookies()).get("g_state")?.value;
  if (!userId || !code || !state || state !== saved) return back("failed");

  const res = await fetch("https://oauth2.googleapis.com/token", {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({
      code,
      client_id: process.env.GOOGLE_CLIENT_ID ?? "",
      client_secret: process.env.GOOGLE_CLIENT_SECRET ?? "",
      redirect_uri: `${u.origin}/api/google/callback`,
      grant_type: "authorization_code",
    }),
  });
  const tok = (await res.json().catch(() => ({}))) as { refresh_token?: string };
  if (!res.ok || !tok.refresh_token) return back("failed");

  await createAdminClient()
    .from("integrations")
    .upsert({ user_id: userId, google_refresh_token_enc: encrypt(tok.refresh_token) }, { onConflict: "user_id" });
  const out = back("connected");
  out.cookies.delete("g_state");
  return out;
}
