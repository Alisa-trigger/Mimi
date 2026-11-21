import { NextResponse } from "next/server";
import { z } from "zod";
import { getUserId } from "@/lib/auth";
import { createAdminClient } from "@/lib/supabase/admin";
import { resolvePendingAlert } from "@/lib/alerts/pending";

/** The Yes/No buttons under "You seem low. Want me to let Sara know?" */
export async function POST(request: Request) {
  const userId = await getUserId();
  if (!userId) return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  const body = z.object({ yes: z.boolean() }).safeParse(await request.json().catch(() => null));
  if (!body.success) return NextResponse.json({ error: "bad_request" }, { status: 400 });
  return NextResponse.json({ reply: await resolvePendingAlert(createAdminClient(), userId, body.data.yes) });
}
