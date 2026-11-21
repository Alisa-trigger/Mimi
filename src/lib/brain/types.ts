import { z } from "zod";

const listName = z.string().trim().min(1).max(60);
const text = z.string().trim().min(1).max(300);

/** Every action the LLM may request. The backend validates, then executes. */
export const ActionSchema = z.discriminatedUnion("action", [
  z.object({ action: z.literal("add_item"), list: listName, item: text, note: z.string().max(300).nullish() }),
  z.object({ action: z.literal("remove_item"), list: listName.nullish(), item: text }),
  z.object({ action: z.literal("check_item"), list: listName.nullish(), item: text }),
  z.object({ action: z.literal("get_list"), list: listName.nullish() }),
  z.object({ action: z.literal("get_all_lists") }),
  z.object({ action: z.literal("set_list_flag"), list: listName, show_on_request: z.boolean() }),
  z.object({
    action: z.literal("create_reminder"),
    text,
    datetime: z.string(), // ISO 8601 with offset
    repeat_rule: z.string().max(200).nullish(), // RRULE, e.g. FREQ=DAILY
  }),
  z.object({ action: z.literal("list_reminders"), range: z.enum(["today", "tomorrow", "week", "all"]).nullish() }),
  z.object({ action: z.literal("cancel_reminder"), id: z.string().min(4).max(40) }),
  z.object({ action: z.literal("snooze_reminder"), id: z.string().max(40).nullish(), minutes: z.number().int().min(1).max(1440) }),
  z.object({ action: z.literal("save_note"), text: z.string().trim().min(1).max(1000) }),
  z.object({ action: z.literal("recall"), query: text }),
  z.object({ action: z.literal("checkin_response"), mood: z.number().int().min(1).max(5), text: z.string().max(500).nullish() }),
  z.object({ action: z.literal("small_talk") }),
  z.object({ action: z.literal("unknown") }),
]);
export type Action = z.infer<typeof ActionSchema>;

export const LLMResponseSchema = z.object({
  reply: z.string().max(600),
  action: ActionSchema,
});
export type LLMResponse = z.infer<typeof LLMResponseSchema>;

export type Source = "whatsapp" | "pwa";
export type ChatMsg = { role: "system" | "user" | "assistant"; content: string };
