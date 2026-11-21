import "server-only";
import { createAdminClient } from "@/lib/supabase/admin";
import { APP_NAME } from "@/config/app";
import { sendPush } from "@/lib/push/send";
import { sendWhatsAppIfInWindow } from "@/lib/whatsapp/window";
import { nextOccurrence } from "./schedule";
import { pushReminderToGoogle } from "@/lib/google/sync";

/**
 * Called every minute by pg_cron (-> /api/cron/tick).
 * Catch-up safe: anything with due_at <= now is sent, even if the server slept.
 * Each reminder gets: 1 notification, then ONE re-nudge after `renotify_minutes`. Never more.
 */
export async function runTick(now = new Date()) {
  const db = createAdminClient();
  const nowIso = now.toISOString();
  const stats = { sent: 0, delivered: 0, renotified: 0, advanced: 0 };

  // 1) Due reminders. Claim atomically (pending -> sent) so overlapping ticks never double-send.
  const { data: due } = await db
    .from("reminders")
    .select("id")
    .eq("status", "pending")
    .lte("due_at", nowIso)
    .limit(200);

  for (const { id } of due ?? []) {
    const { data: claimed } = await db
      .from("reminders")
      .update({ status: "sent", last_notified_at: nowIso })
      .eq("id", id)
      .eq("status", "pending")
      .select("id, user_id, text")
      .maybeSingle();
    if (!claimed) continue;
    const res = await sendPush(db, claimed.user_id, {
      title: APP_NAME,
      body: `Just a gentle nudge: ${claimed.text}`,
      reminderId: claimed.id,
      url: "/reminders",
    });
    stats.sent++;
    stats.delivered += res.delivered;
    // Free only inside the 24h WhatsApp window; skipped silently otherwise.
    await sendWhatsAppIfInWindow(db, claimed.user_id, `Just a gentle nudge: ${claimed.text}
(Reply "snooze 10 minutes" if you need a little longer.)`);
  }

  // 2) One re-nudge for unacknowledged reminders.
  const { data: sent } = await db
    .from("reminders")
    .select("id, user_id, text, rrule, due_at, last_notified_at, renotified_at, acknowledged_at")
    .eq("status", "sent")
    .is("acknowledged_at", null)
    .limit(200);

  const userIds = [...new Set((sent ?? []).map((r) => r.user_id))];
  const { data: users } = userIds.length
    ? await db.from("users").select("id, renotify_minutes").in("id", userIds)
    : { data: [] as { id: string; renotify_minutes: number }[] };
  const gap = new Map((users ?? []).map((u) => [u.id, u.renotify_minutes ?? 15]));

  for (const r of sent ?? []) {
    const last = r.last_notified_at ? new Date(r.last_notified_at).getTime() : 0;
    const minutes = gap.get(r.user_id) ?? 15;

    if (!r.renotified_at && now.getTime() - last >= minutes * 60_000) {
      const { data: claimed } = await db
        .from("reminders")
        .update({ renotified_at: nowIso })
        .eq("id", r.id)
        .is("renotified_at", null)
        .select("id")
        .maybeSingle();
      if (claimed) {
        await sendPush(db, r.user_id, {
          title: APP_NAME,
          body: `Whenever you're ready: ${r.text}`,
          reminderId: r.id,
          url: "/reminders",
        });
        stats.renotified++;
      }
    } else if (r.renotified_at && r.rrule && now.getTime() - last >= 60 * 60_000) {
      // 3) Repeating + ignored: stop nagging, roll forward so tomorrow's still fires.
      const next = nextOccurrence(r.rrule, new Date(r.due_at), now);
      if (next) {
        await db
          .from("reminders")
          .update({ due_at: next.toISOString(), status: "pending", last_notified_at: null, renotified_at: null })
          .eq("id", r.id);
        stats.advanced++;
        await pushReminderToGoogle(r.id, db);
      }
    }
  }
  return stats;
}
