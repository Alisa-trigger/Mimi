import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";

export async function GET(request: Request) {
  const { searchParams, origin } = new URL(request.url);
  const code = searchParams.get("code");

  if (code) {
    const supabase = await createClient();
    const { error } = await supabase.auth.exchangeCodeForSession(code);
    if (!error) {
      const { data: { user } } = await supabase.auth.getUser();
      const { data: profile } = user
        ? await supabase.from("users").select("onboarded").eq("id", user.id).maybeSingle()
        : { data: null };
      return NextResponse.redirect(`${origin}${profile?.onboarded ? "/home" : "/onboarding"}`);
    }
  }
  return NextResponse.redirect(`${origin}/login?error=auth`);
}
