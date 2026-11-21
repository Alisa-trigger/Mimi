import { DateTime } from "luxon";

export type Slot = { date: string; time: string };

/**
 * Which check-in slots are due right now? A slot is due from its time until `graceMin` later,
 * so a missed tick (server sleep) still sends it. `sent` holds "YYYY-MM-DD|HH:MM" keys already sent.
 */
export function dueSlots(now: DateTime, tz: string, times: string[], sent: Set<string>, graceMin = 90): Slot[] {
  const local = now.setZone(tz);
  const out: Slot[] = [];
  for (const t of times) {
    const m = /^(\d{1,2}):(\d{2})$/.exec(t);
    if (!m) continue;
    const at = local.set({ hour: +m[1], minute: +m[2], second: 0, millisecond: 0 });
    if (!at.isValid) continue;
    const date = at.toFormat("yyyy-MM-dd");
    const time = at.toFormat("HH:mm");
    if (local >= at && local < at.plus({ minutes: graceMin }) && !sent.has(`${date}|${time}`)) {
      out.push({ date, time });
    }
  }
  return out;
}

export const MOOD_LABELS = ["Rough", "Low", "Okay", "Good", "Great"] as const;

export const MOOD_REPLY: Record<number, string> = {
  1: "Thank you for telling me. I'm here 💛",
  2: "That sounds like a heavy day. Go gently 🌿",
  3: "Okay is okay. Steady counts 🌿",
  4: "Glad to hear it 🌿",
  5: "Lovely. Hold onto that 💛",
};
