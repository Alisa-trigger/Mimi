import { NextResponse } from "next/server";
import { z } from "zod";
import { getUserId } from "@/lib/auth";
import { createAdminClient } from "@/lib/supabase/admin";
import { cancelReminder, completeReminder, findReminder, snoozeReminder } from "@/lib/reminders/actions";

const Body = z.discriminatedUnion("action", [
  z.object({ action: z.literal("done") }),
  z.object({ action: z.literal("cancel") }),
  z.object({ action: z.literal("snooze"), minutes: z.number().int().min(1).max(1440) }),
]);

/** Used by PWA buttons AND by notification action buttons (service worker). */
export async function POST(request: Request, ctx: { params: Promise<{ id: string }> }) {
  const userId = await getUserId();
  if (!userId) return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  const parsed = Body.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: "bad_request" }, { status: 400 });

  const { id } = await ctx.params;
  const db = createAdminClient();
  const r = await findReminder(db, userId, id); // scoped to this user
  if (!r) return NextResponse.json({ error: "not_found" }, { status: 404 });

  if (parsed.data.action === "done") await completeReminder(db, r);
  else if (parsed.data.action === "cancel") await cancelReminder(db, r);
  else await snoozeReminder(db, r, parsed.data.minutes);
  return NextResponse.json({ ok: true });
}
