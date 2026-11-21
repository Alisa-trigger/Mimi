import "server-only";
import { safeError } from "@/lib/safeError";
import { createAdminClient } from "@/lib/supabase/admin";
import { handleMessage } from "@/lib/brain";
import { transcribe } from "@/lib/transcribe";
import { downloadMedia, sendWhatsAppText } from "./client";
import { LINK_RE } from "./verify";

type WaMessage = {
  id: string;
  from: string;
  type: string;
  text?: { body?: string };
  audio?: { id?: string };
  location?: { latitude?: number; longitude?: number; name?: string };
};
type WaStatus = { id: string; status: string; errors?: { code?: number }[] };
export type WaPayload = {
  entry?: { changes?: { value?: { messages?: WaMessage[]; statuses?: WaStatus[] } }[] }[];
};

const NOT_LINKED =
  "Hi 🌿 I don't know this number yet. Open the app → Settings → WhatsApp, get a code, and send it here as: link 123456";

export async function processWebhook(payload: WaPayload) {
  // Delivery reports for messages WE sent (sent / delivered / read / failed + Meta error code).
  // Recorded compactly in whatsapp_seen so we can see why a message did not reach the phone.
  const statuses = (payload.entry ?? []).flatMap((e) => (e.changes ?? []).flatMap((c) => c.value?.statuses ?? []));
  for (const s of statuses) {
    const code = s.errors?.[0]?.code;
    await createAdminClient().from("whatsapp_seen").insert({ id: `st:${s.status}${code ? `:${code}` : ""}:${s.id.slice(-14)}` });
  }

  const msgs = (payload.entry ?? []).flatMap((e) => (e.changes ?? []).flatMap((c) => c.value?.messages ?? []));
  for (const m of msgs) {
    try {
      await processOne(m);
    } catch (e) {
      // Log only the error TYPE: messages can echo request headers (i.e. secrets).
      console.error("WhatsApp message failed:", safeError(e));
    }
  }
}

async function processOne(m: WaMessage) {
  const db = createAdminClient();

  // De-dupe: Meta retries. First insert wins.
  const { error: dup } = await db.from("whatsapp_seen").insert({ id: m.id });
  if (dup) return;

  const from = m.from; // digits only, e.g. 923001234567

  // 1) Account linking: "link 123456"
  const linkMatch = m.type === "text" ? m.text?.body?.match(LINK_RE) : null;
  if (linkMatch) {
    const { data: row } = await db
      .from("integrations")
      .select("user_id")
      .eq("whatsapp_link_code", linkMatch[1])
      .gt("whatsapp_link_expires", new Date().toISOString())
      .maybeSingle();
    if (!row) return void (await sendWhatsAppText(from, "That code didn't work or has expired. Please get a new one in the app 🌿"));
    const { error } = await db
      .from("integrations")
      .update({ whatsapp_number: from, whatsapp_link_code: null, whatsapp_link_expires: null })
      .eq("user_id", row.user_id);
    return void (await sendWhatsAppText(
      from,
      error ? "Hmm, I couldn't link this number. Please try again 🌿" : "Linked ✓ You can talk to me here now. Try “need to buy milk” 🌿",
    ));
  }

  // 2) Who is this?
  const { data: link } = await db.from("integrations").select("user_id").eq("whatsapp_number", from).maybeSingle();
  if (!link) return void (await sendWhatsAppText(from, NOT_LINKED));

  // 3) Turn the message into text.
  let text: string | null = null;
  if (m.type === "text") {
    text = m.text?.body ?? null;
  } else if (m.type === "audio" && m.audio?.id) {
    const blob = await downloadMedia(m.audio.id);
    if (blob) {
      const t = await transcribe(blob, "voice.ogg").catch(() => null);
      if (t?.ok) text = t.text;
    }
    if (!text) return void (await sendWhatsAppText(from, "I couldn't hear that clearly. Could you say it once more? 🌿"));
  } else if (m.type === "location" && m.location?.latitude !== undefined) {
    const { latitude: la, longitude: lo, name } = m.location;
    text = `Remember this location${name ? ` (${name})` : ""}: https://maps.google.com/?q=${la},${lo}`;
  } else {
    return void (await sendWhatsAppText(from, "I can read text, voice notes and locations for now 🌿"));
  }
  if (!text) return;

  // 4) Same brain as the app.
  const { reply } = await handleMessage(link.user_id, text, "whatsapp");
  await sendWhatsAppText(from, reply);
}
