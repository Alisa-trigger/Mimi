import "server-only";
import * as webpush from "web-push";
import type { SupabaseClient } from "@supabase/supabase-js";

let configured = false;
function configure() {
  if (configured) return true;
  const pub = process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY;
  const priv = process.env.VAPID_PRIVATE_KEY;
  if (!pub || !priv) return false;
  webpush.setVapidDetails(process.env.VAPID_SUBJECT || "mailto:admin@example.com", pub, priv);
  configured = true;
  return true;
}

export type PushResult = { delivered: number; failed: string[] };
export type PushPayload = { title: string; body: string; reminderId?: string; url?: string };

/** Sends to all of a user's devices. Prunes dead subscriptions. Returns delivered count + failure codes. */
export async function sendPush(db: SupabaseClient, userId: string, payload: PushPayload): Promise<PushResult> {
  if (!configure()) return { delivered: 0, failed: ["vapid_not_configured"] };
  const { data: subs } = await db.from("push_subscriptions").select("id, endpoint, keys").eq("user_id", userId);
  let delivered = 0;
  const failed: string[] = [];
  await Promise.all(
    (subs ?? []).map(async (s) => {
      try {
        await webpush.sendNotification(
          { endpoint: s.endpoint, keys: s.keys as { p256dh: string; auth: string } },
          JSON.stringify(payload),
          { TTL: 60 * 60 },
        );
        delivered++;
      } catch (e) {
        const code = (e as { statusCode?: number }).statusCode;
        failed.push(String(code ?? "network"));
        console.error("push failed:", code ?? "network");
        if (code === 404 || code === 410) await db.from("push_subscriptions").delete().eq("id", s.id);
      }
    }),
  );
  return { delivered, failed };
}
