import { NextResponse } from "next/server";
import { z } from "zod";
import { DateTime } from "luxon";
import { getUserId } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { parseRRule } from "@/lib/reminders/schedule";
import { background } from "@/lib/background";
import { pushReminderToGoogle } from "@/lib/google/sync";

const Body = z.object({
  text: z.string().trim().min(1).max(300),
  due_at: z.string(), // ISO (UTC) from the browser
  rrule: z.string().max(200).nullish(),
});

/** Manual creation from the Reminders screen (the chat path goes through the brain). */
export async function POST(request: Request) {
  const userId = await getUserId();
  if (!userId) return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  const parsed = Body.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: "bad_request" }, { status: 400 });

  const due = DateTime.fromISO(parsed.data.due_at);
  if (!due.isValid) return NextResponse.json({ error: "bad_time" }, { status: 400 });
  if (parsed.data.rrule && !parseRRule(parsed.data.rrule, due.toJSDate())) {
    return NextResponse.json({ error: "bad_rule" }, { status: 400 });
  }

  const supabase = await createClient();
  const { data: profile } = await supabase.from("users").select("timezone").eq("id", userId).maybeSingle();
  const { data: created, error } = await supabase.from("reminders").insert({
    user_id: userId,
    text: parsed.data.text,
    due_at: due.toUTC().toISO(),
    rrule: parsed.data.rrule ?? null,
    timezone: profile?.timezone ?? "Asia/Karachi",
    status: "pending",
  }).select("id").single();
  if (created) background(() => pushReminderToGoogle(created.id));
  return error ? NextResponse.json({ error: "server" }, { status: 500 }) : NextResponse.json({ ok: true });
}
