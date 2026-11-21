import { readFileSync } from "node:fs";
const env = Object.fromEntries(readFileSync(".env.local","utf8").split(/\r?\n/).filter(l=>l.includes("=")&&!l.startsWith("#")).map(l=>[l.slice(0,l.indexOf("=")).trim(),l.slice(l.indexOf("=")+1).trim()]));
const H = { Authorization: `Bearer ${env.GROQ_API_KEY}` };

const c = await fetch("https://api.groq.com/openai/v1/chat/completions", {
  method: "POST", headers: { ...H, "Content-Type": "application/json" },
  body: JSON.stringify({ model: "llama-3.3-70b-versatile", messages: [{ role: "user", content: "Reply with the JSON {\"ok\":true}" }], response_format: { type: "json_object" }, max_tokens: 20 }),
});
console.log("chat:", c.status, c.ok ? (await c.json()).choices[0].message.content : (await c.text()).slice(0, 200));

// 1s of silence, 16kHz mono WAV
const n = 16000, buf = Buffer.alloc(44 + n * 2);
buf.write("RIFF",0); buf.writeUInt32LE(36 + n*2,4); buf.write("WAVEfmt ",8); buf.writeUInt32LE(16,16);
buf.writeUInt16LE(1,20); buf.writeUInt16LE(1,22); buf.writeUInt32LE(16000,24); buf.writeUInt32LE(32000,28);
buf.writeUInt16LE(2,32); buf.writeUInt16LE(16,34); buf.write("data",36); buf.writeUInt32LE(n*2,40);
const f = new FormData();
f.append("file", new Blob([buf], { type: "audio/wav" }), "s.wav");
f.append("model", "whisper-large-v3-turbo"); f.append("response_format", "verbose_json");
const w = await fetch("https://api.groq.com/openai/v1/audio/transcriptions", { method: "POST", headers: H, body: f });
console.log("whisper:", w.status, w.ok ? "reachable, model ok" : (await w.text()).slice(0, 200));
