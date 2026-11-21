/**
 * Trusted-contact alert RULES. Pure functions, no I/O, rule-based only.
 * Nothing here ever asks an LLM to guess how the user feels.
 *
 * Consent model: a contact is only ever alertable if the user switched
 * `consent_enabled` ON for that contact. Disabled by default.
 */
export type Contact = {
  id: string;
  name: string;
  relationship: string | null;
  email: string | null;
  phone: string | null;
  consent_enabled: boolean;
};
export type RuleType = "mood_low" | "no_response" | "explicit";
export type Rule = { trigger_type: RuleType; threshold: number | null; enabled: boolean };
export type Trigger = RuleType | "crisis";

/** Contacts that may be alerted for `trigger` right now. Empty array = do nothing. */
export function eligibleContacts(
  trigger: Trigger,
  ctx: { mood?: number },
  contacts: Contact[],
  rules: Rule[],
): Contact[] {
  // Must have explicit consent AND a channel we can actually use (email; SMS/WhatsApp cost money).
  const base = contacts.filter((c) => c.consent_enabled && !!c.email);
  if (!base.length) return [];

  // Crisis: if the alert feature is on at all (any consenting contact), notify them.
  if (trigger === "crisis") return base;

  const rule = rules.find((r) => r.trigger_type === trigger);
  if (!rule?.enabled) return [];
  if (trigger === "mood_low") {
    if (ctx.mood === undefined || ctx.mood > (rule.threshold ?? 1)) return [];
  }
  return base;
}

/** "tell Sara I need help" -> that contact. Returns null if the sentence isn't a help request. */
export function matchExplicitHelp(text: string, contacts: Contact[]): Contact | null {
  if (!/\b(tell|let|inform|notify|message|text|alert|call)\b/i.test(text) || !/\bhelp\b/i.test(text)) return null;
  const lower = text.toLowerCase();
  const byName = contacts.find((c) => {
    const first = c.name.trim().split(/\s+/)[0]?.toLowerCase();
    return !!first && new RegExp(`\\b${first.replace(/[^a-z0-9]/g, "")}\\b`).test(lower);
  });
  if (byName) return byName;
  return contacts.length === 1 ? contacts[0] : null;
}

export const YES_RE = /^\s*(y|yes|yeah|yep|yup|ok|okay|sure|please|haan|han|ha|ji|jee|theek hai)\b/i;
export const NO_RE = /^\s*(n|no|nope|nah|nahi|nahin|na|mat|don'?t)\b/i;
