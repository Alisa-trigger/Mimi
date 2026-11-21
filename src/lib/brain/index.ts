import "server-only";
import { DateTime } from "luxon";
import { createAdminClient } from "@/lib/supabase/admin";
import { DEFAULT_TIMEZONE } from "@/config/app";
import { crisisReply, isCrisis } from "./crisis";
import { executeAction } from "./execute";
import { fallbackParse } from "./fallback";
import { defaultLLM, type LLMProvider } from "./llm";
import { buildSystemPrompt } from "./prompt";
import { LLMResponseSchema, type ChatMsg, type LLMResponse, type Source } from "./types";

const MAX_MESSAGES_PER_HOUR = 60; // protects the free LLM tier
const MAX_INPUT_CHARS = 1500;

export function parseModelOutput(raw: string): LLMResponse | null {
  const start = raw.indexOf("{");
  const end = raw.lastIndexOf("}");
  if (start < 0 || end <= start) return null;
  try {
    const obj = JSON.parse(raw.slice(start, end + 1));
    // Models often emit "" or null for unused fields; treat those as absent.
    if (obj && typeof obj.action === "object" && obj.action) {
      for (const k of Object.keys(obj.action)) if (obj.action[k] === "") delete obj.action[k];
    }
    const parsed = LLMResponseSchema.safeParse(obj);
    return parsed.success ? parsed.data : null;
  } catch {
    return null;
  }
}

/**
 * THE brain. WhatsApp, PWA chat and voice all call this one function.
 * The LLM only proposes a JSON action; this code validates and executes it.
 */
export async function handleMessage(
  userId: string,
  rawText: string,
  source: Source,
  opts: { llm?: LLMProvider; now?: DateTime } = {},
): Promise<{ reply: string }> {
  const db = createAdminClient();
  const text = rawText.trim().slice(0, MAX_INPUT_CHARS);
  if (!text) return { reply: "I didn't catch that. Could you say it once more?" };

  const save = (role: "user" | "assistant", content: string) =>
    db.from("messages").insert({ user_id: userId, source, role, content });

  // 1) Crisis path: hard-coded, before any LLM call. (Phase 7 adds trusted-contact alert here.)
  if (isCrisis(text)) {
    const reply = crisisReply();
    await save("user", text);
    await save("assistant", reply);
    return { reply };
  }

  // 2) Rate limit (free-tier protection).
  const since = new Date(Date.now() - 3600_000).toISOString();
  const { count } = await db
    .from("messages")
    .select("id", { count: "exact", head: true })
    .eq("user_id", userId)
    .eq("role", "user")
    .gte("created_at", since);
  if ((count ?? 0) >= MAX_MESSAGES_PER_HOUR) {
    return { reply: "Let's take a little pause and talk again in a bit 🌿" };
  }

  // 3) Context.
  const { data: profile } = await db.from("users").select("timezone").eq("id", userId).maybeSingle();
  const timezone = profile?.timezone || DEFAULT_TIMEZONE;
  const now = (opts.now ?? DateTime.now()).setZone(timezone);

  const [{ data: lists }, { data: reminders }, { data: history }] = await Promise.all([
    db.from("lists").select("name").eq("user_id", userId),
    db
      .from("reminders")
      .select("id, text, due_at")
      .eq("user_id", userId)
      .in("status", ["pending", "sent"])
      .order("due_at")
      .limit(10),
    db.from("messages").select("role, content").eq("user_id", userId).order("created_at", { ascending: false }).limit(6),
  ]);

  await save("user", text);

  const llm = opts.llm ?? defaultLLM();
  const messages: ChatMsg[] = [
    { role: "system", content: buildSystemPrompt({ timezone, now, lists: (lists ?? []).map((l) => l.name), reminders: reminders ?? [] }) },
    ...((history ?? []).reverse() as ChatMsg[]),
    { role: "user", content: text },
  ];

  // 4) LLM -> validated action; keyword fallback if the model is down or returns junk.
  let result: LLMResponse | null = null;
  try {
    result = parseModelOutput(await llm.chat(messages, { json: true }));
  } catch (e) {
    console.error("LLM failed:", e instanceof Error ? e.message : "unknown"); // never log message content
  }
  result ??= fallbackParse(text, now);

  let reply: string;
  if (!result) {
    reply = "I'm having a little trouble understanding right now. You can say things like “add milk to Store” or “remind me in 10 minutes to call Ali” 🌿";
  } else {
    try {
      reply = await executeAction({ db, userId, timezone, now, llm }, result.action, result.reply);
    } catch (e) {
      console.error("Action failed:", e instanceof Error ? e.message : "unknown");
      reply = "Hmm, something went wrong on my side. Could you try once more?";
    }
  }

  await save("assistant", reply);
  return { reply };
}
