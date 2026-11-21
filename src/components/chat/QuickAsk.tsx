"use client";

import { useState } from "react";
import { Button } from "@/components/ui/Button";
import { Input } from "@/components/ui/Input";
import { VoiceButton } from "./VoiceButton";

export function QuickAsk() {
  const [text, setText] = useState("");
  const [reply, setReply] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function send(content: string) {
    const t = content.trim();
    if (!t || busy) return;
    setBusy(true);
    setText("");
    try {
      const res = await fetch("/api/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ text: t }),
      });
      const data = await res.json();
      setReply(res.ok ? data.reply : "I couldn't reach my thoughts just now 🌿");
    } catch {
      setReply("You seem to be offline 🌿");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div>
      <form onSubmit={(e) => { e.preventDefault(); void send(text); }} className="flex items-center gap-2">
        <label htmlFor="quick" className="sr-only">Talk to Mimi</label>
        <Input id="quick" value={text} onChange={(e) => setText(e.target.value)} placeholder="Talk to Mimi…" maxLength={1500} autoComplete="off" />
        <VoiceButton value={text} onChange={setText} onError={setReply} />
        <Button type="submit" disabled={busy || !text.trim()} className="px-5">Send</Button>
      </form>
      {reply && <p role="status" className="mt-3 whitespace-pre-wrap rounded-2xl bg-primary-soft px-4 py-3">{reply}</p>}
    </div>
  );
}
