import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import { alertContacts, loadAlertConfig, type AlertKind } from "./send";
import { eligibleContacts } from "./rules";

const PENDING_TTL_MS = 2 * 3600_000;

export async function setPendingAlert(db: SupabaseClient, userId: string, kind: AlertKind) {
  await db.from("users").update({ pending_alert_reason: kind, pending_alert_at: new Date().toISOString() }).eq("id", userId);
}

export async function clearPendingAlert(db: SupabaseClient, userId: string) {
  await db.from("users").update({ pending_alert_reason: null, pending_alert_at: null }).eq("id", userId);
}

export function hasLivePending(p: { pending_alert_reason: string | null; pending_alert_at: string | null } | null) {
  return !!p?.pending_alert_reason && !!p.pending_alert_at && Date.now() - new Date(p.pending_alert_at).getTime() < PENDING_TTL_MS;
}

/** The user answered "You seem low, want me to let Sara know?" */
export async function resolvePendingAlert(db: SupabaseClient, userId: string, yes: boolean): Promise<string> {
  const { data: p } = await db.from("users").select("pending_alert_reason, pending_alert_at").eq("id", userId).maybeSingle();
  await clearPendingAlert(db, userId);
  if (!hasLivePending(p)) return "Okay 🌿";
  if (!yes) return "Okay, I won't. I'm here whenever you want to talk 💛";

  const cfg = await loadAlertConfig(db, userId);
  const kind = p!.pending_alert_reason as AlertKind;
  // Re-check consent at the moment of sending (it may have been switched off since).
  const targets = eligibleContacts(kind, { mood: 1 }, cfg.contacts, cfg.rules.map((r) => ({ ...r, threshold: r.threshold ?? 5 })));
  if (!targets.length) return "Okay. Alerts are switched off right now, so I haven't contacted anyone 🌿";
  const { sent, failed } = await alertContacts(db, userId, cfg.userName, kind, targets);
  if (sent.length) return `I've let ${sent.join(" and ")} know 💛`;
  return `I couldn't reach ${failed.join(" or ") || "anyone"}. Maybe send them a message yourself? I'm here 💛`;
}
