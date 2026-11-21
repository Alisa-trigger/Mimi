"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/Button";
import { Mascot } from "@/components/ui/Mascot";
import { PushToggle } from "@/components/push/PushToggle";
import { createClient } from "@/lib/supabase/client";
import { APP_NAME } from "@/config/app";

export default function Onboarding() {
  const [step, setStep] = useState(0);
  const router = useRouter();

  async function finish() {
    const supabase = createClient();
    const { data: { user } } = await supabase.auth.getUser();
    if (user) await supabase.from("users").update({ onboarded: true }).eq("id", user.id);
    router.replace("/home");
  }

  const screens = [
    <div key="0" className="space-y-3">
      <h1 className="text-3xl">Hi, I&apos;m {APP_NAME}</h1>
      <p>I keep your lists, remind you at the right time, and never nag. Just tell me things like “need to buy milk” or “kal 5 baje doctor mimi dilana”. English, Roman Urdu or both.</p>
    </div>,
    <div key="1" className="space-y-3">
      <h1 className="text-3xl">Gentle nudges</h1>
      <p>Turn on notifications so I can remind you on time.</p>
      <PushToggle />
    </div>,
    <div key="2" className="space-y-3">
      <h1 className="text-3xl">You&apos;re all set</h1>
      <p>Connecting WhatsApp and Google Tasks comes next, and you can do it any time in Settings.</p>
    </div>,
  ];

  return (
    <main className="fade-in mx-auto flex min-h-dvh max-w-md flex-col items-center justify-center gap-8 px-6 text-center">
      <Mascot size={110} />
      <div className="w-full text-left">{screens[step]}</div>
      <div className="flex w-full items-center justify-between gap-3">
        <span className="text-muted" aria-label={`Step ${step + 1} of 3`}>{step + 1} / 3</span>
        {step < 2 ? (
          <Button onClick={() => setStep(step + 1)}>{step === 1 ? "Skip or continue" : "Next"}</Button>
        ) : (
          <Button onClick={finish}>Let&apos;s begin</Button>
        )}
      </div>
    </main>
  );
}
