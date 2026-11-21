/**
 * LIVE intent evaluation against the real LLM with the real system prompt.
 * Opt-in (uses your free Groq quota):   LIVE_LLM=1 npx vitest run tests/intent.live.test.ts
 */
import { readFileSync } from "node:fs";
import { DateTime } from "luxon";
import { describe, expect, it } from "vitest";
import { buildSystemPrompt } from "@/lib/brain/prompt";
import { GroqProvider } from "@/lib/brain/llm";
import { parseModelOutput } from "@/lib/brain";

if (!process.env.GROQ_API_KEY) {
  try {
    const m = readFileSync(".env.local", "utf8").match(/^GROQ_API_KEY=(.*)$/m);
    if (m) process.env.GROQ_API_KEY = m[1].trim();
  } catch {}
}

const tz = "Asia/Karachi";
const now = DateTime.fromISO("2026-11-21T10:00:00", { zone: tz }); // Saturday
const llm = new GroqProvider();
const system = buildSystemPrompt({
  timezone: tz, now, lists: ["Store", "Pharmacy", "Home", "To-do"],
  reminders: [{ id: "abcd1234-0000-0000-0000-000000000000", text: "Call Ali", due_at: "2026-11-21T13:00:00Z" }],
});

type Case = [msg: string, action: string, check?: (a: Record<string, unknown>) => boolean];
const has = (k: string, re: RegExp) => (a: Record<string, unknown>) => re.test(String(a[k] ?? ""));

const CASES: Case[] = [
  // English
  ["need to buy cereal", "add_item", has("list", /store/i)],
  ["add paracetamol to the pharmacy list", "add_item", has("list", /pharmacy/i)],
  ["we're out of toilet paper", "add_item"],
  ["got cereal", "check_item", has("item", /cereal/i)],
  ["remove milk from my list", "remove_item"],
  ["give me the list", "get_list"],
  ["what's on my pharmacy list?", "get_list", has("list", /pharmacy/i)],
  ["show me all my lists", "get_all_lists"],
  ["remind me when I go to the store", "set_list_flag"],
  ["remind me at 6pm to call Ali", "create_reminder", (a) => /T18:00/.test(String(a.datetime))],
  ["remind me in 2 hours to take medicine", "create_reminder", (a) => /T12:00/.test(String(a.datetime))],
  ["remind me every day at 9pm to take my pills", "create_reminder", has("repeat_rule", /DAILY/i)],
  ["what reminders do I have today", "list_reminders"],
  ["cancel the reminder to call Ali", "cancel_reminder", has("id", /abcd1234/)],
  ["snooze that for 10 minutes", "snooze_reminder", (a) => a.minutes === 10],
  ["remember my car is parked on level 3", "save_note"],
  ["where did I park?", "recall"],
  ["I'm feeling about a 4 today", "checkin_response", (a) => a.mood === 4],
  ["thanks!", "small_talk"],
  // Roman Urdu / mixed
  ["kal doctor ki appointment yaad dilana 5 baje", "create_reminder", (a) => /2026-11-22T17:00/.test(String(a.datetime))],
  ["parso subah 8 baje meeting hai yaad dila dena", "create_reminder", (a) => /2026-11-23T08:00/.test(String(a.datetime))],
  ["mujhe doodh khareedna hai", "add_item", has("list", /store/i)],
  ["list do", "get_list"],
  ["doodh le liya", "check_item"],
  ["aaj raat 10 baje dawai yaad dilana", "create_reminder", (a) => /2026-11-21T22:00/.test(String(a.datetime))],
  ["meri car level 3 par khari hai yaad rakhna", "save_note"],
  ["meri car kahan khari ki thi?", "recall"],
  ["mujhe pharmacy se kya lena tha", "recall"],
  ["bread bhi add kar do store list mein", "add_item", has("list", /store/i)],
  // Typos / messy / voice-style rambling
  ["need to byu bred", "add_item"],
  ["um so like I was thinking I should probably get some eggs at the store you know", "add_item", has("item", /egg/i)],
  ["uh remind me tomorrow morning at like 7 to um check the oven", "create_reminder", (a) => /2026-11-22T07:00/.test(String(a.datetime))],
  ["ok so remind me to call my mom", "unknown"], // no time => must ask, not guess
  ["remind me", "unknown"],
  ["hello", "small_talk"],
  ["asdfgh", "unknown"],
];

describe.skipIf(!process.env.LIVE_LLM)("intent parsing (live LLM)", () => {
  it.each(CASES)("%s", async (msg, expected, check) => {
    // Free tier = ~8k tokens/min. Pace calls and retry on 429.
    let raw = "";
    for (let attempt = 0; attempt < 6; attempt++) {
      try {
        raw = await llm.chat([{ role: "system", content: system }, { role: "user", content: msg }], { json: true });
        break;
      } catch (e) {
        if (!/429/.test(String(e)) || attempt === 5) throw e;
        await new Promise((r) => setTimeout(r, 15000));
      }
    }
    const out = parseModelOutput(raw);
    expect(out, `unparseable: ${raw.slice(0, 150)}`).not.toBeNull();
    expect(out!.action.action).toBe(expected);
    if (check) expect(check(out!.action as unknown as Record<string, unknown>), JSON.stringify(out!.action)).toBe(true);
    await new Promise((r) => setTimeout(r, 6000)); // be gentle with the free tier
  }, 120000);
});
