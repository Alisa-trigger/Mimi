import { beforeAll, describe, expect, it } from "vitest";
import { randomBytes } from "node:crypto";

describe("token encryption", () => {
  beforeAll(() => { process.env.TOKEN_ENCRYPTION_KEY = randomBytes(32).toString("base64"); });

  it("round-trips", async () => {
    const { encrypt, decrypt } = await import("@/lib/crypto");
    const t = "1//0gRefreshTokenExample";
    expect(decrypt(encrypt(t))).toBe(t);
  });
  it("is randomised and not plaintext", async () => {
    const { encrypt } = await import("@/lib/crypto");
    const a = encrypt("secret"), b = encrypt("secret");
    expect(a).not.toBe(b);
    expect(a).not.toContain("secret");
  });
  it("detects tampering", async () => {
    const { encrypt, decrypt } = await import("@/lib/crypto");
    const [iv, tag, ct] = encrypt("secret").split(".");
    const bad = Buffer.from(ct, "base64"); bad[0] ^= 1;
    expect(() => decrypt([iv, tag, bad.toString("base64")].join("."))).toThrow();
  });
  it("rejects a wrong-sized key", async () => {
    process.env.TOKEN_ENCRYPTION_KEY = "short";
    const { encrypt } = await import("@/lib/crypto");
    expect(() => encrypt("x")).toThrow();
  });
});
