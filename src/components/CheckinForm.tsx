"use client";

import { useState } from "react";
import { Button } from "@/components/ui/Button";
import { Input } from "@/components/ui/Input";
import { MOOD_LABELS } from "@/lib/checkins/slots";

export function CheckinForm({ prompted }: { prompted: boolean }) {
  const [mood, setMood] = useState<number | null>(null);
  const [text, setText] = useState("");
  const [reply, setReply] = useState<string | null>(null);
  const [ask, setAsk] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function submit() {
    if (!mood || busy) return;
    setBusy(true);
    const res = await fetch("/api/checkins", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ mood, text: text || null }) });
    const d = await res.json().catch(() => null);
    setBusy(false);
    if (res.ok && d) { setReply(d.reply); setAsk(d.ask); setText(""); }
  }

  async function confirm(yes: boolean) {
    const res = await fetch("/api/alerts/confirm", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ yes }) });
    const d = await res.json().catch(() => null);
    setAsk(null);
    if (d) setReply(d.reply);
  }

  if (reply) {
    return (
      <div className="space-y-3" role="status">
        <p className="whitespace-pre-wrap rounded-2xl bg-primary-soft px-4 py-3">{reply}</p>
        {ask && (
          <div className="flex gap-2">
            <Button onClick={() => confirm(true)}>Yes, let them know</Button>
            <Button variant="ghost" onClick={() => confirm(false)}>No</Button>
          </div>
        )}
        {!ask && <Button variant="ghost" onClick={() => { setReply(null); setMood(null); }}>Log another</Button>}
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <p className="text-lg">{prompted ? "Hey 🌿 how are you feeling today?" : "How are you feeling right now?"}</p>
      <div role="radiogroup" aria-label="Mood from 1 to 5" className="grid grid-cols-5 gap-2">
        {MOOD_LABELS.map((label, i) => (
          <button
            key={label}
            type="button"
            role="radio"
            aria-checked={mood === i + 1}
            onClick={() => setMood(i + 1)}
            className={`flex min-h-16 flex-col items-center justify-center rounded-2xl border text-sm font-semibold ${
              mood === i + 1 ? "border-primary bg-primary text-primary-fg" : "border-border bg-surface"
            }`}
          >
            <span className="text-xl">{i + 1}</span>
            <span>{label}</span>
          </button>
        ))}
      </div>
      <label className="sr-only" htmlFor="ci-note">Anything to add? (optional)</label>
      <Input id="ci-note" value={text} onChange={(e) => setText(e.target.value)} placeholder="Anything to add? (optional)" maxLength={500} />
      <Button onClick={submit} disabled={!mood || busy}>Save</Button>
    </div>
  );
}
