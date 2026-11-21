import { createHmac } from "node:crypto";
import { describe, expect, it } from "vitest";
import { LINK_RE, verifySignature } from "@/lib/whatsapp/verify";

const sign = (body: string, secret: string) => "sha256=" + createHmac("sha256", secret).update(body).digest("hex");

describe("WhatsApp webhook signature", () => {
  const body = '{"entry":[]}';
  it("accepts a valid signature", () => expect(verifySignature(body, sign(body, "s3cret"), "s3cret")).toBe(true));
  it("rejects a wrong secret", () => expect(verifySignature(body, sign(body, "other"), "s3cret")).toBe(false));
  it("rejects a tampered body", () => expect(verifySignature(body + " ", sign(body, "s3cret"), "s3cret")).toBe(false));
  it("rejects missing / malformed headers", () => {
    expect(verifySignature(body, null, "s3cret")).toBe(false);
    expect(verifySignature(body, "abc", "s3cret")).toBe(false);
    expect(verifySignature(body, "sha256=short", "s3cret")).toBe(false);
  });
});

describe("link command", () => {
  it.each(["link 123456", "  LINK 654321 ", "Link 000111"])("matches %s", (s) => expect(LINK_RE.test(s)).toBe(true));
  it.each(["link 12345", "link 1234567", "please link 123456", "link abc123"])("ignores %s", (s) => expect(LINK_RE.test(s)).toBe(false));
});
