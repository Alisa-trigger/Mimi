import { NextResponse } from "next/server";
import { getUserId } from "@/lib/auth";
import { createAdminClient } from "@/lib/supabase/admin";
import { sendPush } from "@/lib/push/send";
import { APP_NAME } from "@/config/app";

/** Settings -> "Send test notification". Tells you whether the push really left the server. */
export async function POST() {
  const userId = await getUserId();
  if (!userId) return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  const result = await sendPush(createAdminClient(), userId, {
    title: APP_NAME,
    body: "Just a gentle test: notifications are working 🌿",
    url: "/home",
  });
  return NextResponse.json(result);
}
