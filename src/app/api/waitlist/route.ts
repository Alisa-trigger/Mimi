import { NextResponse } from "next/server";
import { createAdminClient } from "@/lib/supabase/admin";

// Best-effort in-memory rate limit (per server instance). Fine for a pre-launch form.
const hits = new Map<string, number[]>();
const WINDOW_MS = 10 * 60 * 1000;
const MAX_HITS = 5;

export async function POST(request: Request) {
  const ip = request.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ?? "unknown";
  const now = Date.now();
  const recent = (hits.get(ip) ?? []).filter((t) => now - t < WINDOW_MS);
  if (recent.length >= MAX_HITS) {
    return NextResponse.json({ error: "slow_down" }, { status: 429 });
  }
  hits.set(ip, [...recent, now]);

  let body: Record<string, unknown>;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "bad_request" }, { status: 400 });
  }

  // Honeypot filled => pretend success, store nothing.
  if (typeof body.website === "string" && body.website.length > 0) {
    return NextResponse.json({ ok: true });
  }

  const email = typeof body.email === "string" ? body.email.trim().toLowerCase() : "";
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email) || email.length > 254) {
    return NextResponse.json({ error: "invalid_email" }, { status: 400 });
  }
  const phone_type = ["android", "iphone", "other"].includes(body.phone_type as string)
    ? (body.phone_type as string)
    : null;
  const note = typeof body.note === "string" ? body.note.trim().slice(0, 300) || null : null;

  const { error } = await createAdminClient()
    .from("waitlist")
    .upsert({ email, phone_type, note }, { onConflict: "email" });

  if (error) return NextResponse.json({ error: "server" }, { status: 500 });
  return NextResponse.json({ ok: true });
}
