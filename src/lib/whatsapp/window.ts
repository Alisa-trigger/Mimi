import "server-only";
import { safeError } from "@/lib/safeError";
import type { SupabaseClient } from "@supabase/supabase-js";
import { sendWhatsAppTemplate, sendWhatsAppText } from "./client";

const WINDOW_MS = 23 * 3600_000; // 24h customer-service window, minus a safety margin

/**
 * WhatsApp is Mimi's primary channel. Delivery order:
 *  1. Inside the 24h window (user messaged us recently): a normal free-form message.
 *  2. Outside it: the pre-approved UTILITY template (Meta's only allowed way to start a chat).
 * Returns false if the user has no linked number or both sends fail.
 */
export async function sendWhatsAppIfInWindow(db: SupabaseClient, userId: string, body: string): Promise<boolean> {
  try {
    const { data: integ } = await db.from("integrations").select("whatsapp_number").eq("user_id", userId).maybeSingle();
    if (!integ?.whatsapp_number) return false;
    const { data: last } = await db
      .from("messages")
      .select("created_at")
      .eq("user_id", userId)
      .eq("source", "whatsapp")
      .eq("role", "user")
      .order("created_at", { ascending: false })
      .limit(1);
    const inWindow = !!last?.[0] && Date.now() - new Date(last[0].created_at).getTime() < WINDOW_MS;
    if (inWindow && (await sendWhatsAppText(integ.whatsapp_number, body))) return true;
    return await sendWhatsAppTemplate(integ.whatsapp_number, body);
  } catch (e) {
    console.error("WhatsApp send failed:", safeError(e));
    return false;
  }
}
