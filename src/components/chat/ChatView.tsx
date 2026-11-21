"use client";

import { useEffect, useRef, useState } from "react";
import { createClient } from "@/lib/supabase/client";
import { Button } from "@/components/ui/Button";
import { Input } from "@/components/ui/Input";
import { Mascot } from "@/components/ui/Mascot";
import { VoiceButton } from "./VoiceButton";

type Msg = { id: string; role: "user" | "assistant"; content: string };

export function ChatView() {
  const [msgs, setMsgs] = useState<Msg[]>([]);
  const [text, setText] = useState("");
  const [busy, setBusy] = useState(false);
  const [loaded, setLoaded] = useState(false);
  const end = useRef<HTMLDivElement>(null);

  useEffect(() => {
    createClient()
      .from("messages")
      .select("id, role, content")
      .order("created_at", { ascending: false })
      .limit(40)
      .then(({ data }) => {
        setMsgs(((data ?? []) as Msg[]).reverse());
        setLoaded(true);
      });
  }, []);

  useEffect(() => {
    end.current?.scrollIntoView({ behavior: "smooth" });
  }, [msgs]);

  async function send(content: string) {
    const t = content.trim();
    if (!t || busy) return;
    setText("");
    setBusy(true);
    setMsgs((m) => [...m, { id: "u" + Date.now(), role: "user", content: t }]);
    try {
      const res = await fetch("/api/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ text: t }),
      });
      const data = await res.json();
      const reply = res.ok ? data.reply : "I couldn't reach my thoughts just now. Please try again 🌿";
      setMsgs((m) => [...m, { id: "a" + Date.now(), role: "assistant", content: reply }]);
    } catch {
      setMsgs((m) => [...m, { id: "e" + Date.now(), role: "assistant", content: "You seem to be offline. I'll be here when you're back 🌿" }]);
    } finally {
      setBusy(false);
    }
  }

  const sysNote = (content: string) => setMsgs((m) => [...m, { id: "s" + Date.now(), role: "assistant", content }]);

  return (
    <div className="mx-auto flex h-dvh max-w-2xl flex-col pb-[calc(3.5rem+env(safe-area-inset-bottom))]">
      <div className="flex-1 space-y-3 overflow-y-auto px-4 pt-6 pb-4" aria-live="polite">
        {loaded && msgs.length === 0 && (
          <div className="flex flex-col items-center gap-3 py-10 text-center text-muted">
            <Mascot />
            <p>Tell me what to remember. Try “need to buy milk” or “kal 5 baje doctor mimi dilana”.</p>
          </div>
        )}
        {msgs.map((m) => (
          <div key={m.id} className={`flex ${m.role === "user" ? "justify-end" : "justify-start"}`}>
            <p
              className={`max-w-[85%] whitespace-pre-wrap rounded-3xl px-4 py-3 ${
                m.role === "user" ? "bg-primary text-primary-fg" : "border border-border bg-surface"
              }`}
            >
              {m.content}
            </p>
          </div>
        ))}
        {busy && <p className="text-muted">…</p>}
        <div ref={end} />
      </div>

      <form
        onSubmit={(e) => {
          e.preventDefault();
          void send(text);
        }}
        className="flex items-center gap-2 border-t border-border bg-bg px-3 py-3"
      >
        <label htmlFor="msg" className="sr-only">Message Mimi</label>
        <Input id="msg" value={text} onChange={(e) => setText(e.target.value)} placeholder="Type or speak…" maxLength={1500} autoComplete="off" />
        <VoiceButton value={text} onChange={setText} onError={sysNote} />
        <Button type="submit" disabled={busy || !text.trim()} className="px-5">Send</Button>
      </form>
    </div>
  );
}
