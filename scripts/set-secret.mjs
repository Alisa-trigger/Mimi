// Usage: node scripts/set-secret.mjs WHATSAPP_TOKEN
// Reads the value from .env.local, encrypts it (AES-256-GCM, same format as src/lib/crypto.ts)
// and stores it in the app_secrets table. Prints nothing secret.
import { readFileSync } from "node:fs";
import { createCipheriv, createHash, randomBytes } from "node:crypto";
import { createClient } from "@supabase/supabase-js";

const env = Object.fromEntries(readFileSync(".env.local","utf8").split(/\r?\n/).filter(l=>l.includes("=")&&!l.startsWith("#")).map(l=>[l.slice(0,l.indexOf("=")).trim(),l.slice(l.indexOf("=")+1).trim()]));
const name = process.argv[2];
const clean = (v) => (v ?? "").replace(/\s+/g, "").replace(/^['"]+|['"]+$/g, "");
const value = clean(env[name]);
if (!value) { console.log(`${name} is empty in .env.local`); process.exit(1); }

const key = Buffer.from(env.TOKEN_ENCRYPTION_KEY ?? "", "base64");
if (key.length !== 32) { console.log("TOKEN_ENCRYPTION_KEY in .env.local is not 32 bytes"); process.exit(1); }
const iv = randomBytes(12);
const c = createCipheriv("aes-256-gcm", key, iv);
const ct = Buffer.concat([c.update(value, "utf8"), c.final()]);
const blob = [iv, c.getAuthTag(), ct].map(b => b.toString("base64")).join(".");

const db = createClient(env.NEXT_PUBLIC_SUPABASE_URL, env.SUPABASE_SERVICE_ROLE_KEY);
for (let i = 0; i < 8; i++) {
  try {
    const { error } = await db.from("app_secrets").upsert({ key: name, value: blob, updated_at: new Date().toISOString() }, { onConflict: "key" }).abortSignal(AbortSignal.timeout(20000));
    if (error) { console.log("failed:", error.message); if (/relation|schema cache|does not exist/i.test(error.message)) { console.log("-> run supabase/migrations/0005_app_secrets.sql first"); process.exit(1); } throw new Error(error.message); }
    console.log(`stored ${name} (${value.length} chars). local encryption-key fingerprint: ${createHash("sha256").update(env.TOKEN_ENCRYPTION_KEY).digest("hex").slice(0,6)}`);
    process.exit(0);
  } catch (e) { await new Promise(r => setTimeout(r, 2500)); }
}
console.log("could not reach the database after several tries");
process.exit(1);
