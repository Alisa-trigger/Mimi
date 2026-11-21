import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import { sendWhatsAppText } from "./client";

const WINDOW_MS = 23 * 3600_000; // 24h customer-service window, minus a safety margin

/**
 * Sends a WhatsApp message ONLY if it is free: the user has linked WhatsApp AND messaged us
 * on WhatsApp within the last 23h. Outside the window Meta requires a paid template, so we
 * silently skip (push notifications still go out).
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
    if (!last?.[0] || Date.now() - new Date(last[0].created_at).getTime() > WINDOW_MS) return false;
    return await sendWhatsAppText(integ.whatsapp_number, body);
  } catch (e) {
    console.error("WhatsApp window send failed:", e instanceof Error ? e.message : "unknown");
    return false;
  }
}
