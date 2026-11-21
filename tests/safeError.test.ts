import { describe, expect, it } from "vitest";
import { safeError } from "@/lib/safeError";

// All tokens below are FAKE.
describe("safeError never leaks credentials into logs", () => {
  it("redacts a Bearer token from a header error", () => {
    const e = new Error('Headers.append: "Bearer FAKEtoken0123456789abcdefghijklmnopqrstuvwxyz" is an invalid header value.');
    const out = safeError(e);
    expect(out).not.toContain("FAKEtoken");
    expect(out).toContain("Bearer [redacted]");
  });
  it("redacts bare long keys", () => expect(safeError(new Error("bad key sk_fake_abcdefghijklmnopqrstuvwxyz123456"))).not.toContain("abcdefghijklmnop"));
  it("keeps short useful messages", () => expect(safeError(new Error("Groq 429"))).toBe("Groq 429"));
  it("handles non-errors", () => expect(safeError(undefined)).toBe("unknown"));
});
