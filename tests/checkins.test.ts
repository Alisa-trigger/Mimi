import { DateTime } from "luxon";
import { describe, expect, it } from "vitest";
import { dueSlots } from "@/lib/checkins/slots";

const tz = "Asia/Karachi";
const at = (iso: string) => DateTime.fromISO(iso, { zone: tz });
const none = new Set<string>();

describe("check-in slots", () => {
  it("not due before the time", () => expect(dueSlots(at("2026-11-21T09:59:00"), tz, ["10:00", "20:00"], none)).toEqual([]));
  it("due at the time", () => expect(dueSlots(at("2026-11-21T10:00:00"), tz, ["10:00", "20:00"], none)).toEqual([{ date: "2026-11-21", time: "10:00" }]));
  it("catch-up: still due 60 min late (server slept)", () => expect(dueSlots(at("2026-11-21T11:00:00"), tz, ["10:00"], none)).toHaveLength(1));
  it("expired after the grace window (no stale 'good morning' at noon)", () => expect(dueSlots(at("2026-11-21T12:00:00"), tz, ["10:00"], none)).toEqual([]));
  it("never sent twice", () => expect(dueSlots(at("2026-11-21T10:01:00"), tz, ["10:00"], new Set(["2026-11-21|10:00"]))).toEqual([]));
  it("evening slot", () => expect(dueSlots(at("2026-11-21T20:30:00"), tz, ["10:00", "20:00"], none)).toEqual([{ date: "2026-11-21", time: "20:00" }]));
  it("uses the USER's timezone, not the server's", () => {
    const utc = DateTime.fromISO("2026-11-21T05:00:00Z"); // 10:00 in Karachi
    expect(dueSlots(utc, tz, ["10:00"], none)).toHaveLength(1);
    expect(dueSlots(utc, "UTC", ["10:00"], none)).toEqual([]);
  });
  it("late-night slot across midnight stays on its own date", () => {
    const s = dueSlots(at("2026-11-21T23:50:00"), tz, ["23:30"], none);
    expect(s).toEqual([{ date: "2026-11-21", time: "23:30" }]);
    expect(dueSlots(at("2026-11-22T00:30:00"), tz, ["23:30"], none)).toEqual([]); // 60 min late but a new day: today's 23:30 hasn't happened
  });
  it("ignores malformed times", () => expect(dueSlots(at("2026-11-21T10:00:00"), tz, ["abc", "25:99", ""], none)).toEqual([]));
});
