import { NextResponse } from "next/server";
import { z } from "zod";
import { getUserId } from "@/lib/auth";
import { createAdminClient } from "@/lib/supabase/admin";
import { decrypt } from "@/lib/crypto";

/** "Delete all my data": removes the auth user; every table cascades from users(id). */
export async function DELETE(request: Request) {
  const userId = await getUserId();
  if (!userId) return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  const body = z.object({ confirm: z.literal("DELETE") }).safeParse(await request.json().catch(() => null));
  if (!body.success) return NextResponse.json({ error: "confirmation_required" }, { status: 400 });

  const db = createAdminClient();
  // Revoke Google access first (best effort), then delete everything.
  const { data } = await db.from("integrations").select("google_refresh_token_enc").eq("user_id", userId).maybeSingle();
  if (data?.google_refresh_token_enc) {
    try {
      await fetch("https://oauth2.googleapis.com/revoke", {
        method: "POST",
        headers: { "Content-Type": "application/x-www-form-urlencoded" },
        body: new URLSearchParams({ token: decrypt(data.google_refresh_token_enc) }),
      });
    } catch {}
  }
  const { error } = await db.auth.admin.deleteUser(userId);
  if (error) return NextResponse.json({ error: "server" }, { status: 500 });
  return NextResponse.json({ ok: true });
}
