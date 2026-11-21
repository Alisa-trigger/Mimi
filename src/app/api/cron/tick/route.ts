import { NextResponse } from "next/server";
import { timingSafeEqual } from "node:crypto";
import { runTick } from "@/lib/reminders/tick";
import { runCheckinTick, runNoResponseAlerts } from "@/lib/checkins/scheduler";

function authorized(request: Request) {
  const secret = process.env.CRON_SECRET;
  if (!secret) return false;
  const given = request.headers.get("authorization") ?? "";
  const expected = `Bearer ${secret}`;
  return given.length === expected.length && timingSafeEqual(Buffer.from(given), Buffer.from(expected));
}

export async function POST(request: Request) {
  if (!authorized(request)) return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  // Independent jobs: one failing must not stop the others.
  const [reminders, checkins, alerts] = await Promise.allSettled([runTick(), runCheckinTick(), runNoResponseAlerts()]);
  const val = <T,>(r: PromiseSettledResult<T>) => (r.status === "fulfilled" ? r.value : { error: true });
  return NextResponse.json({ ...val(reminders), checkins: val(checkins), alerts: val(alerts) });
}
// Allow GET too so you can trigger it manually while testing (still needs the secret).
export const GET = POST;

// Vercel Hobby defaults to 10s; allow up to 30s (LLM / Whisper / batch work).
export const maxDuration = 30;
