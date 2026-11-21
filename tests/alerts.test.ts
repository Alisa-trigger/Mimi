import { describe, expect, it } from "vitest";
import { eligibleContacts, matchExplicitHelp, NO_RE, YES_RE, type Contact, type Rule } from "@/lib/alerts/rules";

const sara: Contact = { id: "1", name: "Sara Khan", relationship: "sister", email: "sara@example.com", phone: null, consent_enabled: true };
const ali: Contact = { id: "2", name: "Ali", relationship: null, email: "ali@example.com", phone: null, consent_enabled: true };
const allOn: Rule[] = [
  { trigger_type: "mood_low", threshold: 1, enabled: true },
  { trigger_type: "no_response", threshold: 24, enabled: true },
  { trigger_type: "explicit", threshold: null, enabled: true },
];
const TRIGGERS = ["mood_low", "no_response", "explicit", "crisis"] as const;

describe("alerts NEVER fire without consent", () => {
  it.each(TRIGGERS)("consent off => nobody for %s (even with every rule on)", (t) => {
    expect(eligibleContacts(t, { mood: 1 }, [{ ...sara, consent_enabled: false }], allOn)).toEqual([]);
  });
  it("no contacts => nobody", () => {
    for (const t of TRIGGERS) expect(eligibleContacts(t, { mood: 1 }, [], allOn)).toEqual([]);
  });
  it("consent on but no email => nobody (no free channel)", () => {
    for (const t of TRIGGERS) expect(eligibleContacts(t, { mood: 1 }, [{ ...sara, email: null }], allOn)).toEqual([]);
  });
  it("only the consenting contact is alerted", () => {
    expect(eligibleContacts("explicit", {}, [sara, { ...ali, consent_enabled: false }], allOn)).toEqual([sara]);
  });
});

describe("rules default OFF", () => {
  const allOff = allOn.map((r) => ({ ...r, enabled: false }));
  it.each(["mood_low", "no_response", "explicit"] as const)("rule disabled => nobody for %s", (t) => {
    expect(eligibleContacts(t, { mood: 1 }, [sara], allOff)).toEqual([]);
  });
  it("missing rule row => nobody", () => expect(eligibleContacts("no_response", {}, [sara], [])).toEqual([]));
});

describe("mood_low threshold", () => {
  it("fires at or below threshold only", () => {
    const r = (th: number): Rule[] => [{ trigger_type: "mood_low", threshold: th, enabled: true }];
    expect(eligibleContacts("mood_low", { mood: 1 }, [sara], r(1))).toHaveLength(1);
    expect(eligibleContacts("mood_low", { mood: 2 }, [sara], r(1))).toHaveLength(0);
    expect(eligibleContacts("mood_low", { mood: 2 }, [sara], r(2))).toHaveLength(1);
    expect(eligibleContacts("mood_low", { mood: 3 }, [sara], r(2))).toHaveLength(0);
    expect(eligibleContacts("mood_low", {}, [sara], r(2))).toHaveLength(0);
  });
});

describe("crisis", () => {
  it("alerts consenting contacts when the feature is on, regardless of individual rules", () => {
    expect(eligibleContacts("crisis", {}, [sara], [])).toEqual([sara]);
  });
});

describe("explicit help request", () => {
  it("matches by first name", () => {
    expect(matchExplicitHelp("tell Sara I need help", [sara, ali])?.id).toBe("1");
    expect(matchExplicitHelp("please let ali know I need help", [sara, ali])?.id).toBe("2");
  });
  it("single contact fallback", () => expect(matchExplicitHelp("tell my sister I need help", [sara])?.id).toBe("1"));
  it("ambiguous with 2 contacts and no name => null", () => expect(matchExplicitHelp("tell someone I need help", [sara, ali])).toBeNull());
  it("ignores ordinary messages", () => {
    expect(matchExplicitHelp("need to buy milk", [sara])).toBeNull();
    expect(matchExplicitHelp("can you help me find my list", [sara])).toBeNull();
  });
});

describe("yes/no replies", () => {
  it.each(["yes", "Yes please", "haan", "ok", "y"])("yes: %s", (s) => expect(YES_RE.test(s)).toBe(true));
  it.each(["no", "nahi", "nope", "don't"])("no: %s", (s) => expect(NO_RE.test(s)).toBe(true));
  it("a normal sentence is neither", () => {
    expect(YES_RE.test("need to buy milk")).toBe(false);
    expect(NO_RE.test("remind me at 5")).toBe(false);
  });
});
