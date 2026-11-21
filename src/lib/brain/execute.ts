import "server-only";
import { DateTime } from "luxon";
import type { SupabaseClient } from "@supabase/supabase-js";
import type { Action } from "./types";
import type { LLMProvider } from "./llm";
import { RECALL_PROMPT } from "./prompt";
import { recordCheckin } from "@/lib/checkins/record";
import { parseRRule } from "@/lib/reminders/schedule";
import { cancelReminder, findReminder, snoozeReminder, syncReminderToGoogle } from "@/lib/reminders/actions";

export type ExecCtx = {
  db: SupabaseClient;
  userId: string;
  timezone: string;
  now: DateTime;
  llm: LLMProvider;
};

type ListRow = { id: string; name: string; last_used_at: string };

const norm = (s: string) => s.trim().toLowerCase();
const fmt = (iso: string, tz: string) => DateTime.fromISO(iso).setZone(tz).toFormat("ccc d LLL, HH:mm");
const bullets = (xs: string[]) => xs.map((x) => `• ${x}`).join("\n");
const withData = (reply: string, data: string) => `${reply}\n${data}`;

async function loadLists(c: ExecCtx): Promise<ListRow[]> {
  const { data } = await c.db.from("lists").select("id, name, last_used_at").eq("user_id", c.userId);
  return data ?? [];
}

async function getOrCreateList(c: ExecCtx, lists: ListRow[], name: string): Promise<ListRow | null> {
  const found = lists.find((l) => norm(l.name) === norm(name));
  if (found) return found;
  const { data } = await c.db
    .from("lists")
    .insert({ user_id: c.userId, name: name.trim() })
    .select("id, name, last_used_at")
    .single();
  if (data) lists.push(data);
  return data;
}

const touch = (c: ExecCtx, id: string) =>
  c.db.from("lists").update({ last_used_at: new Date().toISOString() }).eq("id", id);

async function findItem(c: ExecCtx, lists: ListRow[], listName: string | null | undefined, item: string) {
  const scope = listName ? lists.filter((l) => norm(l.name) === norm(listName)) : lists;
  if (!scope.length) return null;
  const { data } = await c.db
    .from("items")
    .select("id, text, list_id")
    .in("list_id", scope.map((l) => l.id))
    .eq("done", false);
  const q = norm(item);
  const items = data ?? [];
  return items.find((i) => norm(i.text) === q) ?? items.find((i) => norm(i.text).includes(q) || q.includes(norm(i.text))) ?? null;
}

function rangeBounds(range: string, c: ExecCtx): [DateTime, DateTime | null] {
  const start = c.now.setZone(c.timezone).startOf("day");
  if (range === "today") return [c.now, start.plus({ days: 1 })];
  if (range === "tomorrow") return [start.plus({ days: 1 }), start.plus({ days: 2 })];
  if (range === "week") return [c.now, start.plus({ days: 7 })];
  return [c.now.minus({ days: 365 }), null];
}

/** Executes a VALIDATED action and returns the text to show the user. */
export async function executeAction(c: ExecCtx, a: Action, llmReply: string): Promise<string> {
  switch (a.action) {
    case "add_item": {
      const lists = await loadLists(c);
      const list = await getOrCreateList(c, lists, a.list);
      if (!list) return "Hmm, I couldn't save that. Could you try once more?";
      await c.db.from("items").insert({ list_id: list.id, text: a.item.trim(), note: a.note ?? null });
      await touch(c, list.id);
      return llmReply;
    }

    case "check_item":
    case "remove_item": {
      const lists = await loadLists(c);
      const hit = await findItem(c, lists, a.list, a.item);
      if (!hit) return `I couldn't find "${a.item}" on your lists. Want me to add it?`;
      if (a.action === "check_item") {
        await c.db.from("items").update({ done: true, done_at: new Date().toISOString() }).eq("id", hit.id);
      } else {
        await c.db.from("items").delete().eq("id", hit.id);
      }
      await touch(c, hit.list_id);
      return llmReply;
    }

    case "get_list": {
      const lists = await loadLists(c);
      let list: ListRow | undefined;
      if (a.list) {
        list = lists.find((l) => norm(l.name) === norm(a.list!));
        if (!list) return `I don't have a "${a.list}" list yet. Want me to start one?`;
      } else {
        const { data: open } = await c.db
          .from("items")
          .select("list_id")
          .in("list_id", lists.map((l) => l.id))
          .eq("done", false);
        const withItems = new Set((open ?? []).map((i) => i.list_id));
        const candidates = lists.filter((l) => withItems.has(l.id)).sort((x, y) => y.last_used_at.localeCompare(x.last_used_at));
        if (candidates.length === 0) return "All your lists are empty right now ☁️";
        if (candidates.length > 1 && candidates[0].last_used_at === candidates[1].last_used_at) {
          return `Which list? ${candidates.map((l) => l.name).join(", ")}`;
        }
        list = candidates[0];
      }
      const { data } = await c.db.from("items").select("text, note").eq("list_id", list.id).eq("done", false).order("created_at");
      await touch(c, list.id);
      if (!data?.length) return `Your ${list.name} list is all clear ☁️`;
      return withData(`${list.name} list:`, bullets(data.map((i) => (i.note ? `${i.text} (${i.note})` : i.text))));
    }

    case "get_all_lists": {
      const lists = await loadLists(c);
      const { data: open } = await c.db
        .from("items")
        .select("list_id")
        .in("list_id", lists.map((l) => l.id))
        .eq("done", false);
      const count = new Map<string, number>();
      (open ?? []).forEach((i) => count.set(i.list_id, (count.get(i.list_id) ?? 0) + 1));
      const lines = lists.map((l) => `${l.name} (${count.get(l.id) ?? 0})`);
      return withData(llmReply, bullets(lines));
    }

    case "set_list_flag": {
      const lists = await loadLists(c);
      const list = await getOrCreateList(c, lists, a.list);
      if (!list) return "Hmm, I couldn't do that. Could you try once more?";
      await c.db.from("lists").update({ show_on_request: a.show_on_request }).eq("id", list.id);
      return llmReply;
    }

    case "create_reminder": {
      const due = DateTime.fromISO(a.datetime, { setZone: true });
      if (!due.isValid) return "What time should I remind you? (for example: tomorrow 5pm)";
      if (due.toMillis() < c.now.toMillis() - 60_000) {
        return "That time has already passed. When should I remind you?";
      }
      const dueDate = due.toJSDate();
      let rrule: string | null = null;
      if (a.repeat_rule) {
        const parsed = parseRRule(a.repeat_rule, dueDate);
        if (!parsed) return "I didn't quite get how often to repeat that. Daily, weekly, or something else?";
        rrule = a.repeat_rule.replace(/^RRULE:/i, "").trim();
      }
      const { data: created, error } = await c.db
        .from("reminders")
        .insert({
          user_id: c.userId,
          text: a.text.trim(),
          due_at: dueDate.toISOString(),
          rrule,
          timezone: c.timezone,
          status: "pending",
        })
        .select("id")
        .single();
      if (error || !created) return "Hmm, I couldn't save that reminder. Could you try once more?";
      syncReminderToGoogle(c.db, created.id);
      return `${llmReply} (${fmt(dueDate.toISOString(), c.timezone)})`;
    }

    case "list_reminders": {
      const [from, to] = rangeBounds(a.range ?? "all", c);
      let q = c.db
        .from("reminders")
        .select("text, due_at, rrule")
        .eq("user_id", c.userId)
        .in("status", ["pending", "sent"])
        .gte("due_at", from.toUTC().toISO()!)
        .order("due_at")
        .limit(15);
      if (to) q = q.lt("due_at", to.toUTC().toISO()!);
      const { data } = await q;
      if (!data?.length) return "No reminders for that time. Nothing to hold in your head ☁️";
      return withData(llmReply, bullets(data.map((r) => `${r.text}: ${fmt(r.due_at, c.timezone)}${r.rrule ? " ↻" : ""}`)));
    }

    case "cancel_reminder": {
      const r = await findReminder(c.db, c.userId, a.id);
      if (!r) return "I couldn't find that reminder. Want to see your reminders?";
      await cancelReminder(c.db, r);
      return llmReply;
    }

    case "snooze_reminder": {
      let r = a.id ? await findReminder(c.db, c.userId, a.id) : null;
      if (!r) {
        const { data } = await c.db
          .from("reminders")
          .select("*")
          .eq("user_id", c.userId)
          .eq("status", "sent")
          .order("last_notified_at", { ascending: false })
          .limit(1);
        r = data?.[0] ?? null;
      }
      if (!r) return "There's nothing to snooze right now ☁️";
      await snoozeReminder(c.db, r, a.minutes);
      return llmReply;
    }

    case "save_note": {
      await c.db.from("notes").insert({ user_id: c.userId, text: a.text.trim() });
      return llmReply;
    }

    case "recall":
      return recall(c, a.query, llmReply);

    case "checkin_response": {
      const r = await recordCheckin(c.db, c.userId, a.mood, a.text);
      return r.ask ? r.reply : llmReply;
    }

    case "small_talk":
    case "unknown":
      return llmReply;
  }
}

async function recall(c: ExecCtx, query: string, fallbackReply: string): Promise<string> {
  const { data: notes } = await c.db
    .from("notes")
    .select("text, created_at")
    .eq("user_id", c.userId)
    .order("created_at", { ascending: false })
    .limit(60);

  const lists = await loadLists(c);
  const { data: items } = lists.length
    ? await c.db.from("items").select("text, list_id").in("list_id", lists.map((l) => l.id)).eq("done", false).limit(100)
    : { data: [] as { text: string; list_id: string }[] };
  const byList = lists
    .map((l) => ({ name: l.name, items: (items ?? []).filter((i) => i.list_id === l.id).map((i) => i.text) }))
    .filter((l) => l.items.length);

  if (!notes?.length && !byList.length) return "I don't have anything saved about that yet ☁️";

  const context =
    "NOTES (newest first):\n" +
    (notes ?? []).map((n) => `- [${fmt(n.created_at, c.timezone)}] ${n.text}`).join("\n") +
    "\n\nOPEN LISTS:\n" +
    byList.map((l) => `- ${l.name}: ${l.items.join(", ")}`).join("\n");

  try {
    const out = await c.llm.chat(
      [
        { role: "system", content: RECALL_PROMPT(c.timezone) },
        { role: "user", content: `${context}\n\nQUESTION: ${query}` },
      ],
      { maxTokens: 200 },
    );
    return out.trim() || fallbackReply;
  } catch {
    // LLM down: plain keyword match over notes.
    const words = norm(query).split(/\W+/).filter((w) => w.length > 2);
    const hits = (notes ?? []).filter((n) => words.some((w) => norm(n.text).includes(w))).slice(0, 3);
    return hits.length ? withData("This is what I have saved:", bullets(hits.map((h) => h.text))) : "I couldn't find that in your notes ☁️";
  }
}
