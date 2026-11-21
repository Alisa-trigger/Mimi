import "server-only";

const GRAPH = "https://graph.facebook.com/v21.0";

/**
 * 24-HOUR WINDOW RULE (important, and why reminders do NOT go through WhatsApp):
 * Free-form messages like these can only be sent as a REPLY within 24h of the user's
 * last message to us. Anything Mimi would START outside that window needs a pre-approved,
 * PAID template. So WhatsApp here is conversation only; time-based reminders use web push.
 */
export async function sendWhatsAppText(to: string, body: string): Promise<boolean> {
  const res = await fetch(`${GRAPH}/${process.env.WHATSAPP_PHONE_NUMBER_ID}/messages`, {
    method: "POST",
    headers: { Authorization: `Bearer ${process.env.WHATSAPP_TOKEN}`, "Content-Type": "application/json" },
    body: JSON.stringify({ messaging_product: "whatsapp", to, type: "text", text: { body: body.slice(0, 3800) } }),
    signal: AbortSignal.timeout(10000),
  });
  if (!res.ok) {
    // Meta's error code explains it (e.g. 131030 = recipient not in the allowed test list). No user content here.
    const e = (await res.json().catch(() => null))?.error as { code?: number; message?: string } | undefined;
    console.error("WhatsApp send failed:", res.status, e?.code ?? "", e?.message?.slice(0, 160) ?? "");
  }
  return res.ok;
}

/** Voice notes: media id -> temporary URL -> bytes (both calls need the token). */
export async function downloadMedia(mediaId: string): Promise<Blob | null> {
  const auth = { Authorization: `Bearer ${process.env.WHATSAPP_TOKEN}` };
  const meta = await fetch(`${GRAPH}/${mediaId}`, { headers: auth, signal: AbortSignal.timeout(10000) });
  if (!meta.ok) return null;
  const { url, mime_type } = (await meta.json()) as { url?: string; mime_type?: string };
  if (!url) return null;
  const file = await fetch(url, { headers: auth, signal: AbortSignal.timeout(20000) });
  if (!file.ok) return null;
  return new Blob([await file.arrayBuffer()], { type: mime_type || "audio/ogg" });
}
