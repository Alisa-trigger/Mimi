import { DateTime } from "luxon";
import type { LLMResponse } from "./types";

const clean = (s: string) => s.trim().replace(/[.!?]+$/, "").trim();

/**
 * Keyword parser used ONLY when the LLM is down or returns garbage.
 * Covers the core commands: add, list, done, remind. English + a little Roman Urdu.
 */
export function fallbackParse(input: string, now: DateTime): LLMResponse | null {
  const t = input.trim();
  const lower = t.toLowerCase();

  // remind me ... (in N min/hours | at H[:MM] [am/pm])
  const rem = lower.match(/\b(?:remind me|yaad dila(?:na|do)?)\b/);
  if (rem) {
    let due: DateTime | null = null;
    let rest = t;
    const rel = lower.match(/\bin (\d{1,3}) ?(min(?:ute)?s?|hours?|hrs?|ghante|ghanta)\b/);
    const abs = lower.match(/\bat (\d{1,2})(?::(\d{2}))? ?(am|pm)?\b/);
    if (rel) {
      const n = parseInt(rel[1], 10);
      due = now.plus(/^(min)/.test(rel[2]) ? { minutes: n } : { hours: n });
      rest = t.replace(new RegExp(rel[0], "i"), "");
    } else if (abs) {
      let h = parseInt(abs[1], 10);
      const m = abs[2] ? parseInt(abs[2], 10) : 0;
      if (abs[3] === "pm" && h < 12) h += 12;
      if (abs[3] === "am" && h === 12) h = 0;
      if (h > 23 || m > 59) return null;
      due = now.set({ hour: h, minute: m, second: 0, millisecond: 0 });
      if (due <= now) due = due.plus({ days: 1 });
      rest = t.replace(new RegExp(abs[0], "i"), "");
    }
    const what = clean(
      rest.replace(/\b(please|remind me|yaad dila(?:na|do)?)\b/gi, "").replace(/^\s*(to|ki|ka)\s+/i, "").replace(/\s+to\s*$/i, ""),
    );
    if (!due || !what) {
      return { reply: "Of course. What should I remind you about, and when?", action: { action: "unknown" } };
    }
    return {
      reply: "Okay, I'll remind you 🌿",
      action: { action: "create_reminder", text: what, datetime: due.toISO()! },
    };
  }

  // check off: "got X", "bought X", "done X", "le liya X"
  let m = lower.match(/^(?:got|bought|done with|done|picked up|le liya|le li)\s+(.+)/);
  if (m) {
    return { reply: "Done ✓ one less thing to hold in your head", action: { action: "check_item", item: clean(m[1]) } };
  }

  // add to a named list: "add X to (my) Y list"
  m = t.match(/^(?:please )?add (.+?) to (?:my |the )?(.+?)(?: list)?$/i);
  if (m) {
    return { reply: "Added 🌿", action: { action: "add_item", list: clean(m[2]), item: clean(m[1]) } };
  }

  // "need to buy X" / "buy X"
  m = lower.match(/^(?:i )?(?:need to |have to |must )?buy (.+)/) ?? lower.match(/^(?:mujhe )?(.+?) (?:khareedna hai|lena hai)$/);
  if (m) {
    return { reply: "Added to your Store list 🛒", action: { action: "add_item", list: "Store", item: clean(m[1]) } };
  }

  // show a list
  m = lower.match(/^(?:show|give me|get|open)?\s*(?:me )?(?:my |the )?(?:(\w+) )?list(?: do| dikhao)?$/);
  if (m || /^list (do|dikhao)$/.test(lower)) {
    const name = m?.[1] && !["my", "the", "a"].includes(m[1]) ? m[1] : undefined;
    return { reply: "Here you go 🌿", action: { action: "get_list", list: name ? name[0].toUpperCase() + name.slice(1) : null } };
  }

  return null;
}
