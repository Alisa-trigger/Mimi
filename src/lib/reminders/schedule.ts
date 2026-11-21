import { RRule } from "rrule";

/**
 * Parse an RRULE string (without DTSTART). Returns null if invalid.
 * NOTE: rrule does its maths in UTC. For zones without DST (Asia/Karachi, default)
 * "every day at 18:00" stays exact. For DST zones it can drift by 1h twice a year.
 */
export function parseRRule(rule: string, dtstart: Date): RRule | null {
  try {
    const clean = rule.replace(/^RRULE:/i, "").trim();
    const opts = RRule.parseString(clean);
    if (opts.freq === undefined) return null;
    // Never allow sub-hourly spam.
    if (opts.freq >= RRule.MINUTELY) return null;
    return new RRule({ ...opts, dtstart });
  } catch {
    return null;
  }
}

/** Next occurrence strictly after `after`, or null if the rule has ended/invalid. */
export function nextOccurrence(rule: string, dueAt: Date, after: Date): Date | null {
  const r = parseRRule(rule, dueAt);
  return r ? r.after(after, false) : null;
}

export function snoozeUntil(now: Date, minutes: number): Date {
  return new Date(now.getTime() + minutes * 60_000);
}
