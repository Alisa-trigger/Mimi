import { NextResponse, after } from "next/server";
import { processWebhook, type WaPayload } from "@/lib/whatsapp/process";
import { verifySignature } from "@/lib/whatsapp/verify";

// Meta's one-time handshake when you register the webhook URL.
export async function GET(request: Request) {
  const p = new URL(request.url).searchParams;
  const expected = process.env.WHATSAPP_VERIFY_TOKEN;
  if (expected && p.get("hub.mode") === "subscribe" && p.get("hub.verify_token") === expected) {
    return new Response(p.get("hub.challenge") ?? "", { status: 200 });
  }
  return new Response("forbidden", { status: 403 });
}

export async function POST(request: Request) {
  const raw = await request.text();
  const secret = process.env.WHATSAPP_APP_SECRET;
  // No secret configured => refuse everything rather than trust unsigned traffic.
  if (!secret || !verifySignature(raw, request.headers.get("x-hub-signature-256"), secret)) {
    console.error("WhatsApp webhook rejected:", !secret ? "WHATSAPP_APP_SECRET not set" : "signature mismatch (wrong app secret?)");
    return NextResponse.json({ error: "bad_signature" }, { status: 401 });
  }
  let payload: WaPayload;
  try {
    payload = JSON.parse(raw);
  } catch {
    return NextResponse.json({ error: "bad_json" }, { status: 400 });
  }
  // Reply 200 fast (Meta retries slow webhooks); do the real work after the response.
  after(() => processWebhook(payload));
  return NextResponse.json({ ok: true });
}

// Vercel Hobby defaults to 10s; allow up to 30s (LLM / Whisper / batch work).
export const maxDuration = 30;
