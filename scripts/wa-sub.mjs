import { readFileSync } from "node:fs";
const env = Object.fromEntries(readFileSync(".env.local","utf8").split(/\r?\n/).filter(l=>l.includes("=")&&!l.startsWith("#")).map(l=>[l.slice(0,l.indexOf("=")).trim(),l.slice(l.indexOf("=")+1).trim()]));
const T = env.WHATSAPP_TOKEN, G = "https://graph.facebook.com/v21.0";
const get = async (u) => { const r = await fetch(u, { headers:{Authorization:`Bearer ${T}`}, signal: AbortSignal.timeout(10000) }); return { s: r.status, j: await r.json().catch(()=>({})) }; };

const ph = await get(`${G}/${env.WHATSAPP_PHONE_NUMBER_ID}?fields=display_phone_number,verified_name,quality_rating,account_mode,status`);
console.log("phone number:", ph.s, JSON.stringify(ph.j).slice(0,300));

const dbg = await get(`${G}/debug_token?input_token=${T}`);
const scopes = dbg.j?.data?.granular_scopes ?? [];
const wabaIds = scopes.filter(s => /whatsapp_business/.test(s.scope)).flatMap(s => s.target_ids ?? []);
console.log("token type/expiry:", dbg.j?.data?.type, dbg.j?.data?.expires_at ? new Date(dbg.j.data.expires_at*1000).toISOString() : "never", "| WABA ids:", [...new Set(wabaIds)]);

for (const id of new Set(wabaIds)) {
  const sub = await get(`${G}/${id}/subscribed_apps`);
  console.log(`WABA ${id} subscribed_apps:`, sub.s, JSON.stringify(sub.j).slice(0,300));
}
process.exit(0);
