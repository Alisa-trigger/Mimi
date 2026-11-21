import { describe, expect, it } from "vitest";
import { nextOccurrence, parseRRule, snoozeUntil } from "@/lib/reminders/schedule";

const due = new Date("2026-11-21T13:00:00Z"); // 18:00 Karachi

describe("reminder scheduling", () => {
  it("daily rolls to the next day", () => {
    const n = nextOccurrence("FREQ=DAILY", due, new Date("2026-11-21T13:05:00Z"));
    expect(n?.toISOString()).toBe("2026-11-22T13:00:00.000Z");
  });

  it("crosses midnight correctly (23:30 Karachi daily)", () => {
    const late = new Date("2026-11-21T18:30:00Z"); // 23:30 PKT
    const n = nextOccurrence("FREQ=DAILY", late, new Date("2026-11-21T18:31:00Z"));
    expect(n?.toISOString()).toBe("2026-11-22T18:30:00.000Z");
  });

  it("catches up after downtime: next occurrence is after NOW, not after due", () => {
    const n = nextOccurrence("FREQ=DAILY", due, new Date("2026-11-25T01:00:00Z"));
    expect(n?.toISOString()).toBe("2026-11-25T13:00:00.000Z");
  });

  it("weekly", () => {
    const n = nextOccurrence("FREQ=WEEKLY", due, new Date("2026-11-21T14:00:00Z"));
    expect(n?.toISOString()).toBe("2026-11-28T13:00:00.000Z");
  });

  it("rejects invalid and sub-hourly rules", () => {
    expect(parseRRule("garbage", due)).toBeNull();
    expect(parseRRule("FREQ=MINUTELY", due)).toBeNull();
    expect(parseRRule("FREQ=SECONDLY", due)).toBeNull();
  });

  it("ended rules return null", () => {
    expect(nextOccurrence("FREQ=DAILY;COUNT=1", due, new Date("2026-11-21T14:00:00Z"))).toBeNull();
  });

  it("snooze 10 min and 1 hr", () => {
    const now = new Date("2026-11-21T23:55:00Z");
    expect(snoozeUntil(now, 10).toISOString()).toBe("2026-11-22T00:05:00.000Z");
    expect(snoozeUntil(now, 60).toISOString()).toBe("2026-11-22T00:55:00.000Z");
  });
});
