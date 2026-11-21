// Sends real example messages to the chosen model with the real prompt shape and prints the parsed action + latency.
import { readFileSync } from "node:fs";
const env = Object.fromEntries(readFileSync(".env.local","utf8").split(/\r?\n/).filter(l=>l.includes("=")&&!l.startsWith("#")).map(l=>[l.slice(0,l.indexOf("=")).trim(),l.slice(l.indexOf("=")+1).trim()]));
const model = env.GROQ_MODEL || "openai/gpt-oss-120b";
const sys = `You are Yaad, a calm memory assistant. Respond with ONE JSON object: {"reply":"short reply in the user's language","action":{"action":"add_item|create_reminder|get_list|check_item|save_note|recall|unknown","list":"..","item":"..","text":"..","datetime":"ISO with +05:00 offset","query":".."}}. Now: Saturday 21 November 2026 17:00 (Asia/Karachi, +05:00). "kal"=tomorrow, "baje"=o'clock. Lists: Store, Pharmacy, Home, To-do.`;
for (const msg of ["need to buy cereal", "kal doctor ki appointment yaad dilana 5 baje", "meri car level 3 par parked hai yaad rakhna", "list do"]) {
  const t0 = Date.now();
  const r = await fetch("https://api.groq.com/openai/v1/chat/completions", { method:"POST", headers:{Authorization:`Bearer ${env.GROQ_API_KEY}`,"Content-Type":"application/json"},
    body: JSON.stringify({ model, messages:[{role:"system",content:sys},{role:"user",content:msg}], response_format:{type:"json_object"}, reasoning_effort:"low", max_completion_tokens:1100, temperature:0.2 })});
  const d = await r.json();
  console.log(`${Date.now()-t0}ms`, r.status, msg, "=>", d.choices?.[0]?.message?.content ?? JSON.stringify(d).slice(0,200));
}
