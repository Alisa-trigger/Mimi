import { NextResponse } from "next/server";
import { randomInt } from "node:crypto";
import { getUserId } from "@/lib/auth";
import { createAdminClient } from "@/lib/supabase/admin";

const mask = (n: string) => `+${n.slice(0, 2)}${"•".repeat(Math.max(n.length - 5, 2))}${n.slice(-3)}`;

export async function GET() {
  const userId = await getUserId();
  if (!userId) return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  const { data } = await createAdminClient().from("integrations").select("whatsapp_number").eq("user_id", userId).maybeSingle();
  return NextResponse.json({ linked: !!data?.whatsapp_number, number: data?.whatsapp_number ? mask(data.whatsapp_number) : null });
}

/** Creates a single-use 6-digit code, valid 15 min. The user sends "link <code>" on WhatsApp. */
export async function POST() {
  const userId = await getUserId();
  if (!userId) return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  const code = String(randomInt(100000, 1000000));
  const { error } = await createAdminClient()
    .from("integrations")
    .upsert({ user_id: userId, whatsapp_link_code: code, whatsapp_link_expires: new Date(Date.now() + 15 * 60_000).toISOString() }, { onConflict: "user_id" });
  if (error) return NextResponse.json({ error: "server" }, { status: 500 });
  return NextResponse.json({ code, to: process.env.WHATSAPP_PUBLIC_NUMBER ?? null });
}

export async function DELETE() {
  const userId = await getUserId();
  if (!userId) return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  await createAdminClient()
    .from("integrations")
    .update({ whatsapp_number: null, whatsapp_link_code: null, whatsapp_link_expires: null })
    .eq("user_id", userId);
  return NextResponse.json({ ok: true });
}
