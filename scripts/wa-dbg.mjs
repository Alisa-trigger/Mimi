import { readFileSync } from "node:fs";
const env = Object.fromEntries(readFileSync(".env.local","utf8").split(/\r?\n/).filter(l=>l.includes("=")&&!l.startsWith("#")).map(l=>[l.slice(0,l.indexOf("=")).trim(),l.slice(l.indexOf("=")+1).trim()]));
const T = env.WHATSAPP_TOKEN;
const j = await (await fetch(`https://graph.facebook.com/v21.0/debug_token?input_token=${T}`, { headers: { Authorization: `Bearer ${T}` } })).json();
const d = j.data ?? {};
console.log(JSON.stringify({ error: j.error?.message?.slice(0,150), type: d.type, valid: d.is_valid, expires: d.expires_at ? new Date(d.expires_at*1000).toISOString() : "never", scopes: d.scopes, granular: d.granular_scopes }, null, 1));
process.exit(0);
