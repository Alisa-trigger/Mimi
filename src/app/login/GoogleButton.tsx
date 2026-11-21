"use client";

import { Button } from "@/components/ui/Button";
import { createClient } from "@/lib/supabase/client";

export function GoogleButton() {
  async function signIn() {
    await createClient().auth.signInWithOAuth({
      provider: "google",
      options: { redirectTo: `${window.location.origin}/auth/callback` },
    });
  }
  return (
    <Button onClick={signIn} className="w-full">
      Continue with Google
    </Button>
  );
}
