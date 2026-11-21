import { readFileSync } from "node:fs";
const env = Object.fromEntries(readFileSync(".env.local","utf8").split(/\r?\n/).filter(l=>l.includes("=")&&!l.startsWith("#")).map(l=>[l.slice(0,l.indexOf("=")).trim(),l.slice(l.indexOf("=")+1).trim()]));
const T = env.WHATSAPP_TOKEN, G = "https://graph.facebook.com/v21.0", H = { Authorization: `Bearer ${T}`, "Content-Type": "application/json" };

const waba = process.argv[2];
const NAME = "mimi_nudge";

const list = await (await fetch(`${G}/${waba}/message_templates?name=${NAME}&fields=name,status,category,language`, { headers: H })).json();
if (list.data?.length) { console.log("exists:", JSON.stringify(list.data)); process.exit(0); }

const r = await fetch(`${G}/${waba}/message_templates`, {
  method: "POST", headers: H, signal: AbortSignal.timeout(15000),
  body: JSON.stringify({
    name: NAME, language: "en", category: "UTILITY",
    components: [{ type: "BODY", text: "Mimi here 🌿 {{1}} Reply here any time to talk to me.", example: { body_text: [["Just a gentle nudge: call Ali."]] } }],
  }),
});
console.log("create:", r.status, JSON.stringify(await r.json()).slice(0, 400));
process.exit(0);
