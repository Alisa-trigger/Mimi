import { NextResponse } from "next/server";
import { z } from "zod";
import { getUserId } from "@/lib/auth";
import { createAdminClient } from "@/lib/supabase/admin";
import { decrypt } from "@/lib/crypto";

export async function GET() {
  const userId = await getUserId();
  if (!userId) return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  const { data } = await createAdminClient().from("integrations").select("google_refresh_token_enc, google_calendar_enabled").eq("user_id", userId).maybeSingle();
  return NextResponse.json({
    configured: !!process.env.GOOGLE_CLIENT_ID,
    connected: !!data?.google_refresh_token_enc,
    calendar: !!data?.google_calendar_enabled,
  });
}

export async function POST(request: Request) {
  const userId = await getUserId();
  if (!userId) return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  const body = z.object({ calendar: z.boolean() }).safeParse(await request.json().catch(() => null));
  if (!body.success) return NextResponse.json({ error: "bad_request" }, { status: 400 });
  await createAdminClient().from("integrations").update({ google_calendar_enabled: body.data.calendar }).eq("user_id", userId);
  return NextResponse.json({ ok: true });
}

export async function DELETE() {
  const userId = await getUserId();
  if (!userId) return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  const db = createAdminClient();
  const { data } = await db.from("integrations").select("google_refresh_token_enc").eq("user_id", userId).maybeSingle();
  if (data?.google_refresh_token_enc) {
    // Best-effort revoke at Google.
    try {
      await fetch("https://oauth2.googleapis.com/revoke", {
        method: "POST",
        headers: { "Content-Type": "application/x-www-form-urlencoded" },
        body: new URLSearchParams({ token: decrypt(data.google_refresh_token_enc) }),
      });
    } catch {}
  }
  await db.from("integrations").update({ google_refresh_token_enc: null, google_calendar_enabled: false }).eq("user_id", userId);
  await db.from("reminders").update({ google_task_id: null, google_event_id: null }).eq("user_id", userId);
  return NextResponse.json({ ok: true });
}
