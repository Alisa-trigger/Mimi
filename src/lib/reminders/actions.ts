import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import { nextOccurrence, snoozeUntil } from "./schedule";
import { background } from "@/lib/background";
import { pushReminderToGoogle } from "@/lib/google/sync";

type Reminder = {
  id: string;
  user_id: string;
  text: string;
  due_at: string;
  rrule: string | null;
  status: string;
};

/** Mirror the new state to Google (Tasks/Calendar) without slowing the user down. */
const sync = (db: SupabaseClient, id: string) => background(() => pushReminderToGoogle(id, db));

/** Mark done. Repeating reminders roll forward to their next occurrence. */
export async function completeReminder(db: SupabaseClient, r: Reminder, now = new Date()) {
  const next = r.rrule ? nextOccurrence(r.rrule, new Date(r.due_at), now) : null;
  const patch = next
    ? {
        due_at: next.toISOString(),
        status: "pending",
        acknowledged_at: now.toISOString(),
        last_notified_at: null,
        renotified_at: null,
      }
    : { status: "done", acknowledged_at: now.toISOString() };
  const out = await db.from("reminders").update(patch).eq("id", r.id).eq("user_id", r.user_id);
  sync(db, r.id);
  return out;
}

export async function snoozeReminder(db: SupabaseClient, r: Reminder, minutes: number, now = new Date()) {
  const out = await db
    .from("reminders")
    .update({
      due_at: snoozeUntil(now, minutes).toISOString(),
      status: "pending",
      last_notified_at: null,
      renotified_at: null,
    })
    .eq("id", r.id)
    .eq("user_id", r.user_id);
  sync(db, r.id);
  return out;
}

export async function cancelReminder(db: SupabaseClient, r: Reminder) {
  const out = await db.from("reminders").update({ status: "cancelled" }).eq("id", r.id).eq("user_id", r.user_id);
  sync(db, r.id);
  return out;
}

/** Find a reminder by full id or the short 8-char prefix shown to the LLM. */
export async function findReminder(db: SupabaseClient, userId: string, id: string): Promise<Reminder | null> {
  const { data } = await db
    .from("reminders")
    .select("*")
    .eq("user_id", userId)
    .in("status", ["pending", "sent"])
    .order("due_at", { ascending: true })
    .limit(100);
  return (data ?? []).find((r) => r.id === id || r.id.startsWith(id)) ?? null;
}

export { sync as syncReminderToGoogle };
