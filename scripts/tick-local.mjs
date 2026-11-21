// Local stand-in for the production scheduler: calls /api/cron/tick every minute.
// Usage: keep `npm run dev` running in one terminal, then in another: npm run tick
import { readFileSync } from "node:fs";

const env = Object.fromEntries(
  readFileSync(".env.local", "utf8")
    .split(/\r?\n/)
    .filter((l) => l.includes("=") && !l.startsWith("#"))
    .map((l) => [l.slice(0, l.indexOf("=")).trim(), l.slice(l.indexOf("=") + 1).trim()]),
);
const base = env.NEXT_PUBLIC_SITE_URL || "http://localhost:3000";

async function tick() {
  try {
    const res = await fetch(`${base}/api/cron/tick`, { headers: { Authorization: `Bearer ${env.CRON_SECRET}` } });
    console.log(new Date().toLocaleTimeString(), res.status, await res.text());
  } catch (e) {
    console.log(new Date().toLocaleTimeString(), "tick failed:", e.message);
  }
}
await tick();
setInterval(tick, 60_000);
