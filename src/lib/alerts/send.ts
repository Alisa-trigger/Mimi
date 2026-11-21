import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import type { Contact } from "./rules";

export type AlertKind = "mood_low" | "no_response" | "explicit" | "crisis";

const BODY: Record<AlertKind, string> = {
  mood_low: "They asked Yaad to let you know when they may be having a hard time. A call or message from you today could mean a lot.",
  no_response: "Yaad hasn't heard back from them in a while, and they asked it to let you know. It may be worth checking in on them.",
  explicit: "They asked Yaad to tell you they need help. Please reach out to them as soon as you can.",
  crisis: "Something they told Yaad suggests they may be in distress. Please check on them right away. In Pakistan, the Umang helpline is 0311-7786264.",
};

/**
 * Sends the alert email via Resend and logs it. Shares NO private content: no messages, no mood.
 * NOTE (cost): SMS/WhatsApp are not used. WhatsApp to a third party outside the 24h window needs a
 * paid template, and SMS is paid. Email is free. Resend's free sender (onboarding@resend.dev) can only
 * deliver to YOUR OWN Resend account email until you verify a domain.
 */
export async function alertContacts(
  db: SupabaseClient,
  userId: string,
  userName: string | null,
  kind: AlertKind,
  contacts: Contact[],
): Promise<{ sent: string[]; failed: string[] }> {
  const sent: string[] = [];
  const failed: string[] = [];
  const key = process.env.RESEND_API_KEY;
  const who = userName?.trim() || "Someone you know";

  for (const c of contacts) {
    if (!c.consent_enabled || !c.email) continue; // belt and braces: never bypass consent
    let ok = false;
    if (key) {
      try {
        const res = await fetch("https://api.resend.com/emails", {
          method: "POST",
          headers: { Authorization: `Bearer ${key}`, "Content-Type": "application/json" },
          body: JSON.stringify({
            from: process.env.RESEND_FROM || "Yaad <onboarding@resend.dev>",
            to: [c.email],
            subject: `A gentle heads-up about ${who}`,
            text: `Hi ${c.name},\n\n${who} chose you as a trusted contact on Yaad, a personal memory and reminder app.\n\n${BODY[kind]}\n\nThis message does not include anything they wrote or shared in the app.\n`,
          }),
          signal: AbortSignal.timeout(10000),
        });
        ok = res.ok;
        if (!ok) console.error("Resend failed:", res.status);
      } catch {
        console.error("Resend request failed");
      }
    }
    if (ok) {
      sent.push(c.name);
      await db.from("alert_log").insert({ user_id: userId, contact_id: c.id, reason: kind });
    } else {
      failed.push(c.name);
    }
  }
  return { sent, failed };
}

export async function loadAlertConfig(db: SupabaseClient, userId: string) {
  const [{ data: contacts }, { data: rules }, { data: profile }] = await Promise.all([
    db.from("trusted_contacts").select("id, name, relationship, email, phone, consent_enabled").eq("user_id", userId),
    db.from("alert_rules").select("trigger_type, threshold, enabled").eq("user_id", userId),
    db.from("users").select("name").eq("id", userId).maybeSingle(),
  ]);
  return {
    contacts: (contacts ?? []) as Contact[],
    rules: (rules ?? []) as import("./rules").Rule[],
    userName: (profile?.name as string | null) ?? null,
  };
}
