import { describe, expect, it } from "vitest";
import { DateTime } from "luxon";
import { fallbackParse } from "@/lib/brain/fallback";
import { parseModelOutput } from "@/lib/brain";

const now = DateTime.fromISO("2026-11-21T10:00:00", { zone: "Asia/Karachi" });
const act = (s: string) => fallbackParse(s, now)?.action;

describe("keyword fallback parser (LLM down)", () => {
  it("need to buy -> Store", () => {
    expect(act("need to buy cereal")).toMatchObject({ action: "add_item", list: "Store", item: "cereal" });
    expect(act("I need to buy milk and eggs")).toMatchObject({ action: "add_item", item: "milk and eggs" });
  });
  it("add X to Y list", () => {
    expect(act("add paracetamol to Pharmacy list")).toMatchObject({ action: "add_item", list: "Pharmacy", item: "paracetamol" });
    expect(act("add batteries to my home list")).toMatchObject({ action: "add_item", list: "home" });
  });
  it("show list", () => {
    expect(act("list do")).toMatchObject({ action: "get_list" });
    expect(act("give me the list")).toMatchObject({ action: "get_list" });
    expect(act("show my store list")).toMatchObject({ action: "get_list", list: "Store" });
  });
  it("check off", () => {
    expect(act("got cereal")).toMatchObject({ action: "check_item", item: "cereal" });
    expect(act("bought milk!")).toMatchObject({ action: "check_item", item: "milk" });
  });
  it("remind in N minutes", () => {
    const r = fallbackParse("remind me in 10 minutes to call Ali", now)!;
    expect(r.action).toMatchObject({ action: "create_reminder", text: "call Ali" });
    if (r.action.action === "create_reminder") {
      expect(DateTime.fromISO(r.action.datetime).toMillis()).toBe(now.plus({ minutes: 10 }).toMillis());
    }
  });
  it("remind at 6pm (today if future, else tomorrow)", () => {
    const r = fallbackParse("remind me to call Ali at 6pm", now)!;
    if (r.action.action !== "create_reminder") throw new Error("wrong action");
    expect(DateTime.fromISO(r.action.datetime, { setZone: true }).toFormat("yyyy-MM-dd HH:mm")).toBe("2026-11-21 18:00");
    const r2 = fallbackParse("remind me to stretch at 9am", now)!;
    if (r2.action.action !== "create_reminder") throw new Error("wrong action");
    expect(DateTime.fromISO(r2.action.datetime, { setZone: true }).toFormat("yyyy-MM-dd HH:mm")).toBe("2026-11-22 09:00");
  });
  it("remind with no time asks a question", () => {
    expect(act("remind me to call Ali")).toMatchObject({ action: "unknown" });
  });
  it("returns null for chatter", () => {
    expect(fallbackParse("how's the weather", now)).toBeNull();
  });
});

describe("LLM output validation (the model never writes to the DB directly)", () => {
  const ok = (o: unknown) => parseModelOutput(JSON.stringify(o));
  it("accepts a valid action", () => {
    expect(ok({ reply: "Added 🛒", action: { action: "add_item", list: "Store", item: "cereal" } })).not.toBeNull();
  });
  it("accepts JSON wrapped in prose/code fences", () => {
    const raw = 'Sure!\n```json\n{"reply":"hi","action":{"action":"small_talk"}}\n```';
    expect(parseModelOutput(raw)).not.toBeNull();
  });
  it.each([
    ["unknown action name", { reply: "x", action: { action: "drop_all_tables" } }],
    ["missing fields", { reply: "x", action: { action: "add_item", list: "Store" } }],
    ["mood out of range", { reply: "x", action: { action: "checkin_response", mood: 9 } }],
    ["snooze absurd", { reply: "x", action: { action: "snooze_reminder", minutes: 99999 } }],
    ["no reply", { action: { action: "small_talk" } }],
  ])("rejects: %s", (_n, o) => expect(ok(o)).toBeNull());
  it("treats empty-string fields as absent", () => {
    const r = ok({ reply: "Here", action: { action: "get_list", list: "", item: "", text: "" } });
    expect(r).not.toBeNull();
  });
  it("rejects non-JSON", () => expect(parseModelOutput("hello there")).toBeNull());
});
