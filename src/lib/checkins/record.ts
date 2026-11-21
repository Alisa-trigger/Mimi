import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import { eligibleContacts } from "@/lib/alerts/rules";
import { loadAlertConfig } from "@/lib/alerts/send";
import { setPendingAlert } from "@/lib/alerts/pending";
import { MOOD_REPLY } from "./slots";

/**
 * Single place a mood gets recorded (chat "3", check-in buttons, LLM checkin_response).
 * If the user opted in to the "mood is low" trigger, this ASKS THEM FIRST; it never alerts on its own.
 */
export async function recordCheckin(db: SupabaseClient, userId: string, mood: number, text?: string | null) {
  await db.from("checkins").insert({ user_id: userId, mood, text: text ?? null });

  // Mark the most recent open prompt (last 6h) as answered.
  const since = new Date(Date.now() - 6 * 3600_000).toISOString();
  const { data: open } = await db
    .from("checkin_prompts")
    .select("id")
    .eq("user_id", userId)
    .is("responded_at", null)
    .gte("sent_at", since)
    .order("sent_at", { ascending: false })
    .limit(1);
  if (open?.[0]) await db.from("checkin_prompts").update({ responded_at: new Date().toISOString() }).eq("id", open[0].id);

  let reply = MOOD_REPLY[mood] ?? "Thank you 🌿";
  let ask: string | null = null;

  const cfg = await loadAlertConfig(db, userId);
  const targets = eligibleContacts("mood_low", { mood }, cfg.contacts, cfg.rules);
  if (targets.length) {
    await setPendingAlert(db, userId, "mood_low");
    ask = targets.map((t) => t.name).join(" and ");
    reply = `${reply.replace(/ [^\w\s]+$/u, "")}\nYou seem low. Want me to let ${ask} know? (yes / no)`;
  }
  return { reply, ask };
}
