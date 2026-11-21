import { readFileSync } from "node:fs";
import { createClient } from "@supabase/supabase-js";
const env = Object.fromEntries(readFileSync(".env.local","utf8").split(/\r?\n/).filter(l=>l.includes("=")&&!l.startsWith("#")).map(l=>[l.slice(0,l.indexOf("=")).trim(),l.slice(l.indexOf("=")+1).trim()]));
console.log("local env:", ["WHATSAPP_TOKEN","WHATSAPP_PHONE_NUMBER_ID","WHATSAPP_PUBLIC_NUMBER"].map(k=>`${k}=${env[k]?"set":"EMPTY"}`).join(" "));
const db = createClient(env.NEXT_PUBLIC_SUPABASE_URL, env.SUPABASE_SERVICE_ROLE_KEY);
const seen = await db.from("whatsapp_seen").select("created_at").order("created_at",{ascending:false}).limit(5);
console.log("messages that reached the server:", seen.error?.message ?? seen.data.length, seen.data?.map(r=>r.created_at));
const i = await db.from("integrations").select("whatsapp_number, whatsapp_link_code, whatsapp_link_expires");
console.log("integrations:", i.error?.message ?? i.data.map(r=>({linked:!!r.whatsapp_number, codeActive:!!r.whatsapp_link_code, expires:r.whatsapp_link_expires})));
if (env.WHATSAPP_TOKEN && env.WHATSAPP_PHONE_NUMBER_ID) {
  try {
    const r = await fetch(`https://graph.facebook.com/v21.0/${env.WHATSAPP_PHONE_NUMBER_ID}?fields=display_phone_number`, { headers:{Authorization:`Bearer ${env.WHATSAPP_TOKEN}`}, signal: AbortSignal.timeout(8000) });
    const j = await r.json();
    console.log("token check:", r.status, r.ok ? "valid" : (j.error?.message ?? "").slice(0,200));
  } catch (e) { console.log("token check failed:", e.message); }
}
process.exit(0);
