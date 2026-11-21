import { readFileSync } from "node:fs";
import { createClient } from "@supabase/supabase-js";
const env = Object.fromEntries(readFileSync(".env.local","utf8").split(/\r?\n/).filter(l=>l.includes("=")&&!l.startsWith("#")).map(l=>[l.slice(0,l.indexOf("=")).trim(),l.slice(l.indexOf("=")+1).trim()]));
const set = (k) => (env[k] ? "set" : "EMPTY");
console.log("local env:", Object.fromEntries(["WHATSAPP_TOKEN","WHATSAPP_PHONE_NUMBER_ID","WHATSAPP_VERIFY_TOKEN","WHATSAPP_APP_SECRET","WHATSAPP_PUBLIC_NUMBER"].map(k=>[k,set(k)])));
const db = createClient(env.NEXT_PUBLIC_SUPABASE_URL, env.SUPABASE_SERVICE_ROLE_KEY);
const seen = await db.from("whatsapp_seen").select("created_at").order("created_at",{ascending:false}).limit(5);
console.log("webhook messages that reached the server:", seen.error?.message ?? seen.data.length, seen.data?.map(r=>r.created_at));
const link = await db.from("integrations").select("whatsapp_number, whatsapp_link_code").not("whatsapp_number","is",null);
console.log("linked WhatsApp numbers:", link.error?.message ?? link.data.length);
// Is the token valid right now? (reads only the phone number's display name)
if (env.WHATSAPP_TOKEN && env.WHATSAPP_PHONE_NUMBER_ID) {
  const r = await fetch(`https://graph.facebook.com/v21.0/${env.WHATSAPP_PHONE_NUMBER_ID}?fields=display_phone_number,verified_name`, { headers: { Authorization: `Bearer ${env.WHATSAPP_TOKEN}` } });
  const j = await r.json();
  console.log("token check:", r.status, r.ok ? "valid" : (j.error?.message ?? "").slice(0,160));
}
