import "server-only";
import { DateTime } from "luxon";
import { createAdminClient } from "@/lib/supabase/admin";
import { APP_NAME, DEFAULT_CHECKIN_TIMES, DEFAULT_TIMEZONE } from "@/config/app";
import { sendPush } from "@/lib/push/send";
import { sendWhatsAppIfInWindow } from "@/lib/whatsapp/window";
import { dueSlots } from "./slots";
import { loadAlertConfig, alertContacts } from "@/lib/alerts/send";
import { eligibleContacts } from "@/lib/alerts/rules";

async function recap(db: ReturnType<typeof createAdminClient>, userId: string, tz: string, now: DateTime) {
  const dayStart = now.setZone(tz).startOf("day");
  const [{ count }, { data: lists }] = await Promise.all([
    db.from("reminders").select("id", { count: "exact", head: true }).eq("user_id", userId).in("status", ["pending", "sent"])
      .gte("due_at", now.toUTC().toISO()!).lt("due_at", dayStart.plus({ days: 1 }).toUTC().toISO()!),
    db.from("lists").select("name, items(done)").eq("user_id", userId),
  ]);
  const open = (lists ?? [])
    .map((l) => ({ name: l.name as string, n: ((l.items ?? []) as { done: boolean }[]).filter((i) => !i.done).length }))
    .filter((l) => l.n > 0)
    .sort((a, b) => b.n - a.n);
  const parts: string[] = [];
  if (count) parts.push(`${count} reminder${count > 1 ? "s" : ""} today`);
  if (open[0]) parts.push(`${open[0].n} thing${open[0].n > 1 ? "s" : ""} on your ${open[0].name} list`);
  return parts.length ? `You have ${parts.join(" and ")}.` : "";
}

/** Sends due check-ins. Idempotent (unique slot per user/day/time) and catch-up safe. */
export async function runCheckinTick(now = new Date()) {
  const db = createAdminClient();
  const luxNow = DateTime.fromJSDate(now);
  const stats = { prompts: 0 };

  const { data: users } = await db.from("users").select("id, timezone, checkin_times").limit(500);
  const since = luxNow.minus({ days: 2 }).toFormat("yyyy-MM-dd");
  const { data: prior } = await db.from("checkin_prompts").select("user_id, slot_date, slot_time").gte("slot_date", since);
  const sentKeys = new Map<string, Set<string>>();
  for (const p of prior ?? []) {
    const k = sentKeys.get(p.user_id) ?? new Set<string>();
    k.add(`${p.slot_date}|${p.slot_time}`);
    sentKeys.set(p.user_id, k);
  }

  for (const u of users ?? []) {
    const tz = u.timezone || DEFAULT_TIMEZONE;
    const times: string[] = u.checkin_times?.length ? u.checkin_times : DEFAULT_CHECKIN_TIMES;
    for (const slot of dueSlots(luxNow, tz, times, sentKeys.get(u.id) ?? new Set())) {
      const { error } = await db.from("checkin_prompts").insert({ user_id: u.id, slot_date: slot.date, slot_time: slot.time });
      if (error) continue; // another tick already claimed it
      const r = await recap(db, u.id, tz, luxNow);
      const text = `Hey 🌿 how are you feeling today? (1–5)${r ? `\n${r}` : ""}`;
      await db.from("messages").insert({ user_id: u.id, source: "pwa", role: "assistant", content: text });
      await sendPush(db, u.id, { title: APP_NAME, body: "Hey, how are you feeling today? (1–5)", url: "/checkins" });
      await sendWhatsAppIfInWindow(db, u.id, text);
      stats.prompts++;
    }
  }
  return stats;
}

/**
 * Opt-in "no response" trigger: the user has not answered ANY check-in (and sent no message)
 * for X hours. Rule-based; sends automatically (the user chose this trigger) and tells them so.
 */
export async function runNoResponseAlerts(now = new Date()) {
  const db = createAdminClient();
  let alerted = 0;
  const { data: rules } = await db.from("alert_rules").select("user_id, threshold").eq("trigger_type", "no_response").eq("enabled", true).limit(500);

  for (const rule of rules ?? []) {
    const hours = rule.threshold ?? 24;
    const userId = rule.user_id as string;
    const [{ data: lastC }, { data: lastM }] = await Promise.all([
      db.from("checkins").select("created_at").eq("user_id", userId).order("created_at", { ascending: false }).limit(1),
      db.from("messages").select("created_at").eq("user_id", userId).eq("role", "user").order("created_at", { ascending: false }).limit(1),
    ]);
    const signal = Math.max(
      lastC?.[0] ? new Date(lastC[0].created_at).getTime() : 0,
      lastM?.[0] ? new Date(lastM[0].created_at).getTime() : 0,
    );
    // Earliest check-in prompt sent after the user's last sign of life.
    const { data: first } = await db.from("checkin_prompts").select("sent_at").eq("user_id", userId)
      .gt("sent_at", new Date(signal).toISOString()).order("sent_at", { ascending: true }).limit(1);
    const promptAt = first?.[0] ? new Date(first[0].sent_at).getTime() : null;
    if (!promptAt || now.getTime() - promptAt < hours * 3600_000) continue;

    // At most one alert per silence.
    const { data: already } = await db.from("alert_log").select("id").eq("user_id", userId).eq("reason", "no_response")
      .gt("sent_at", new Date(promptAt).toISOString()).limit(1);
    if (already?.length) continue;

    const cfg = await loadAlertConfig(db, userId);
    const targets = eligibleContacts("no_response", {}, cfg.contacts, cfg.rules);
    if (!targets.length) continue;
    const { sent } = await alertContacts(db, userId, cfg.userName, "no_response", targets);
    if (sent.length) {
      alerted++;
      await db.from("messages").insert({ user_id: userId, source: "pwa", role: "assistant",
        content: `I hadn't heard from you for a while, so I let ${sent.join(" and ")} know, as you asked. I'm here whenever you're ready 💛` });
    }
  }
  return { alerted };
}
