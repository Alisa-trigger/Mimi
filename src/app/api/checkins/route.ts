import { NextResponse } from "next/server";
import { z } from "zod";
import { getUserId } from "@/lib/auth";
import { createAdminClient } from "@/lib/supabase/admin";
import { recordCheckin } from "@/lib/checkins/record";

const Body = z.object({ mood: z.number().int().min(1).max(5), text: z.string().trim().max(500).nullish() });

export async function POST(request: Request) {
  const userId = await getUserId();
  if (!userId) return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  const body = Body.safeParse(await request.json().catch(() => null));
  if (!body.success) return NextResponse.json({ error: "bad_request" }, { status: 400 });
  return NextResponse.json(await recordCheckin(createAdminClient(), userId, body.data.mood, body.data.text));
}
