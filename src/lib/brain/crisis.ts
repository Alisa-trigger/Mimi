/**
 * HARD-CODED crisis path. Runs BEFORE the LLM, never delegated to it.
 * Mimi does not counsel or diagnose; it responds calmly and points to help.
 * (Alerting the trusted contact is wired in Phase 7 via `onCrisis`.)
 */

const PATTERNS: RegExp[] = [
  // English
  /\bsuicid/i,
  /\bkill (myself|my self)\b/i,
  /\bend (my|it all|my life)\b/i,
  /\bwant(ed)? to die\b/i,
  /\bdon'?t want to (live|be alive|exist)\b/i,
  /\bhurt(ing)? myself\b/i,
  /\bself[- ]?harm/i,
  /\bbetter off (dead|without me)\b/i,
  /\bno reason to live\b/i,
  // Roman Urdu
  /\bkhud ?kushi\b/i,
  /\bkhudkushi\b/i,
  /\bmar ?jana chahta\b/i,
  /\bmarna chahta\b/i,
  /\bmarna chahti\b/i,
  /\bapni jaan (le|dena|de)\b/i,
  /\bjeena nahi chahta\b/i,
  /\bjeena nahin chahta\b/i,
  /\bzindagi khatam\b/i,
  /\bkhud ko (khatam|nuqsan|hurt)\b/i,
  // Urdu script
  /خودکشی/,
  /مرنا چاہ/,
  /جان دے/,
];

export function isCrisis(text: string): boolean {
  return PATTERNS.some((re) => re.test(text));
}

export const HELPLINE = "Umang: 0311-7786264";

export function crisisReply(): string {
  return (
    "I'm really glad you told me. You don't have to carry this alone 💛\n" +
    `Please reach out to someone who can help right now: ${HELPLINE} (Pakistan). ` +
    "If you're in danger, call your local emergency number or go to someone near you.\n" +
    "Main yahan hoon. Aap akelay nahi hain."
  );
}
