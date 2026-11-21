import "server-only";
import { createClient } from "@/lib/supabase/server";

/** Returns the signed-in user's id, or null. API routes call this themselves (proxy skips /api). */
export async function getUserId(): Promise<string | null> {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  return user?.id ?? null;
}
