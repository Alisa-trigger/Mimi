import { describe, expect, it } from "vitest";
import { crisisReply, isCrisis } from "@/lib/brain/crisis";

describe("crisis path", () => {
  it.each([
    "I want to kill myself",
    "i dont want to live anymore",
    "thinking about suicide",
    "mujhe khudkushi ke khayal aa rahe hain",
    "main marna chahta hoon",
    "I want to die",
    "I keep wanting to hurt myself",
  ])("detects: %s", (m) => expect(isCrisis(m)).toBe(true));

  it.each([
    "remind me to kill the lights at 9",
    "need to buy cereal",
    "kal doctor ki appointment 5 baje",
    "my deadline is killing me, remind me tomorrow",
  ])("does not trigger on: %s", (m) => expect(isCrisis(m)).toBe(false));

  it("reply includes the Umang helpline", () => {
    expect(crisisReply()).toContain("0311-7786264");
  });
});
