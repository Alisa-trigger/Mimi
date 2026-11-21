"use client";

import { useState } from "react";
import { Button } from "@/components/ui/Button";
import { Input } from "@/components/ui/Input";

export function WaitlistForm() {
  const [state, setState] = useState<"idle" | "sending" | "done" | "error">("idle");

  async function onSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setState("sending");
    const f = new FormData(e.currentTarget);
    try {
      const res = await fetch("/api/waitlist", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(Object.fromEntries(f)),
      });
      setState(res.ok ? "done" : "error");
    } catch {
      setState("error");
    }
  }

  if (state === "done") {
    return <p role="status">You&apos;re on the list. Thank you 💛</p>;
  }

  return (
    <form onSubmit={onSubmit} className="flex flex-col gap-3">
      <label className="sr-only" htmlFor="email">Email</label>
      <Input id="email" name="email" type="email" required placeholder="you@example.com" autoComplete="email" />
      <label className="sr-only" htmlFor="phone_type">Your phone</label>
      <select
        id="phone_type"
        name="phone_type"
        defaultValue=""
        className="min-h-12 rounded-2xl border border-border bg-surface px-4"
      >
        <option value="">Which phone do you use? (optional)</option>
        <option value="android">Android</option>
        <option value="iphone">iPhone</option>
        <option value="other">Other</option>
      </select>
      <Input name="note" maxLength={300} placeholder="What would you want most? (optional)" />
      {/* Honeypot: real people never fill this in. */}
      <input name="website" tabIndex={-1} autoComplete="off" aria-hidden="true" className="hidden" />
      <Button type="submit" disabled={state === "sending"}>
        {state === "sending" ? "Sending…" : "Notify me"}
      </Button>
      {state === "error" && (
        <p role="alert" className="text-sm text-danger">Something went wrong. Please try again.</p>
      )}
    </form>
  );
}
