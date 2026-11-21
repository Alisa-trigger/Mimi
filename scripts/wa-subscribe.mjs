import { readFileSync } from "node:fs";
const env = Object.fromEntries(readFileSync(".env.local","utf8").split(/\r?\n/).filter(l=>l.includes("=")&&!l.startsWith("#")).map(l=>[l.slice(0,l.indexOf("=")).trim(),l.slice(l.indexOf("=")+1).trim()]));
const T = env.WHATSAPP_TOKEN, G = "https://graph.facebook.com/v21.0", H = { Authorization: `Bearer ${T}` };
const dbg = await (await fetch(`${G}/debug_token?input_token=${T}`, { headers: H })).json();
const waba = (dbg.data?.granular_scopes ?? []).filter(s => /whatsapp_business_management/.test(s.scope)).flatMap(s => s.target_ids ?? [])[0];
if (!waba) { console.log("no WABA id found"); process.exit(1); }
const r = await fetch(`${G}/${waba}/subscribed_apps`, { method: "POST", headers: H, signal: AbortSignal.timeout(10000) });
console.log("subscribe:", r.status, JSON.stringify(await r.json()).slice(0, 200));
const sub = await (await fetch(`${G}/${waba}/subscribed_apps`, { headers: H })).json();
console.log("now subscribed:", (sub.data ?? []).map(d => d.whatsapp_business_api_data?.name));
process.exit(0);
