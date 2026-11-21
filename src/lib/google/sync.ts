import "server-only";
import { safeError } from "@/lib/safeError";
import type { SupabaseClient } from "@supabase/supabase-js";
import { createAdminClient } from "@/lib/supabase/admin";
import { getAccessToken, gfetch } from "./client";

const TASKS = "https://tasks.googleapis.com/tasks/v1/lists/@default/tasks";
const CAL = "https://www.googleapis.com/calendar/v3/calendars/primary/events";

type Row = {
  id: string; user_id: string; text: string; due_at: string; rrule: string | null;
  timezone: string; status: string; google_task_id: string | null; google_event_id: string | null;
};

/**
 * Mirrors a reminder's CURRENT state to Google (Tasks, and Calendar if enabled).
 * Call after any create / done / snooze / cancel. Never throws; Mimi works fine without Google.
 */
export async function pushReminderToGoogle(reminderId: string, db: SupabaseClient = createAdminClient()) {
  try {
    const { data: r } = await db.from("reminders").select("*").eq("id", reminderId).maybeSingle<Row>();
    if (!r) return;
    const token = await getAccessToken(db, r.user_id);
    if (!token) return;
    const { data: integ } = await db.from("integrations").select("google_calendar_enabled").eq("user_id", r.user_id).maybeSingle();

    const patch: Partial<Pick<Row, "google_task_id" | "google_event_id">> = {};
    const open = r.status === "pending" || r.status === "sent";

    // ── Google Tasks ──
    // (Tasks only stores a due DATE; the exact time lives in the notes and in Calendar.)
    const taskBody = {
      title: r.text,
      notes: `Mimi reminder, ${new Date(r.due_at).toLocaleString("en-GB", { timeZone: r.timezone })}`,
      due: new Date(r.due_at).toISOString(),
    };
    if (r.status === "cancelled") {
      if (r.google_task_id) {
        await gfetch(token, `${TASKS}/${r.google_task_id}`, "DELETE");
        patch.google_task_id = null;
      }
    } else if (r.status === "done") {
      if (r.google_task_id) await gfetch(token, `${TASKS}/${r.google_task_id}`, "PATCH", { status: "completed" });
    } else if (open) {
      if (r.google_task_id) {
        const res = await gfetch(token, `${TASKS}/${r.google_task_id}`, "PATCH", { ...taskBody, status: "needsAction" });
        if (res.status === 404) patch.google_task_id = null; // deleted on Google's side: recreate next time
      } else {
        const res = await gfetch(token, TASKS, "POST", taskBody);
        if (res.ok) patch.google_task_id = ((await res.json()) as { id: string }).id;
      }
    }

    // ── Google Calendar (optional) ──
    if (integ?.google_calendar_enabled) {
      const start = new Date(r.due_at);
      const event = {
        summary: r.text,
        description: "Created by Mimi",
        start: { dateTime: start.toISOString(), timeZone: r.timezone },
        end: { dateTime: new Date(start.getTime() + 15 * 60_000).toISOString(), timeZone: r.timezone },
        reminders: { useDefault: false, overrides: [{ method: "popup", minutes: 0 }] },
        ...(r.rrule ? { recurrence: [`RRULE:${r.rrule}`] } : {}),
      };
      if (r.status === "cancelled") {
        if (r.google_event_id) {
          await gfetch(token, `${CAL}/${r.google_event_id}`, "DELETE");
          patch.google_event_id = null;
        }
      } else if (open) {
        if (r.google_event_id && !r.rrule) {
          await gfetch(token, `${CAL}/${r.google_event_id}`, "PATCH", event);
        } else if (!r.google_event_id) {
          const res = await gfetch(token, CAL, "POST", event);
          if (res.ok) patch.google_event_id = ((await res.json()) as { id: string }).id;
        }
      }
    }

    if (Object.keys(patch).length) await db.from("reminders").update(patch).eq("id", r.id);
  } catch (e) {
    console.error("Google sync failed:", safeError(e));
  }
}
