import { NextResponse } from "next/server";
import { timingSafeEqual } from "node:crypto";
import { fingerprint, getSecret } from "@/lib/secrets";

// Diagnostic: reports whether WhatsApp config is present and accepted by Meta.
// Protected by CRON_SECRET. Never returns secret values (only set/length).
export async function GET(request: Request) {
  const secret = process.env.CRON_SECRET ?? "";
  const given = request.headers.get("authorization") ?? "";
  const expected = `Bearer ${secret}`;
  if (!secret || given.length !== expected.length || !timingSafeEqual(Buffer.from(given), Buffer.from(expected))) {
    return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  }

  const info = (k: string) => ({ set: !!process.env[k], length: (process.env[k] ?? "").length });
  const raw = process.env.WHATSAPP_TOKEN ?? "";
  const resolved = await getSecret("WHATSAPP_TOKEN"); // what the bot really uses
  const token = resolved.value;
  const phoneId = process.env.WHATSAPP_PHONE_NUMBER_ID ?? "";

  let meta: unknown = "skipped (token or phone number id missing)";
  if (token && phoneId) {
    try {
      const r = await fetch(`https://graph.facebook.com/v21.0/${phoneId}?fields=display_phone_number,verified_name`, {
        headers: { Authorization: `Bearer ${token}` },
        signal: AbortSignal.timeout(8000),
      });
      const j = await r.json().catch(() => ({}));
      meta = r.ok
        ? { ok: true, number: j.display_phone_number }
        : { ok: false, status: r.status, code: j.error?.code, message: String(j.error?.message ?? "").slice(0, 160) };
    } catch {
      meta = { ok: false, error: "network" };
    }
  }

  return NextResponse.json({
    encryptionKeyFingerprint: fingerprint(process.env.TOKEN_ENCRYPTION_KEY ?? ""),
    deployment: (process.env.VERCEL_GIT_COMMIT_SHA ?? "local").slice(0, 7),
    env: {
      WHATSAPP_TOKEN: { ...info("WHATSAPP_TOKEN"), cleanedLength: token.length, tail: token.slice(-4), hadStrayChars: raw.replace(/s+/g, "").replace(/^['"]+|['"]+$/g, "").length !== raw.length, usedSource: resolved.source },
      WHATSAPP_PHONE_NUMBER_ID: { ...info("WHATSAPP_PHONE_NUMBER_ID"), value: phoneId }, // an id, not a secret
      WHATSAPP_VERIFY_TOKEN: info("WHATSAPP_VERIFY_TOKEN"),
      WHATSAPP_APP_SECRET: info("WHATSAPP_APP_SECRET"),
      WHATSAPP_PUBLIC_NUMBER: info("WHATSAPP_PUBLIC_NUMBER"),
    },
    meta,
  });
}
