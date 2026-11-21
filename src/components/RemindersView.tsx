"use client";

import { useCallback, useEffect, useState } from "react";
import { createClient } from "@/lib/supabase/client";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { Input } from "@/components/ui/Input";
import { EmptyState } from "@/components/layout/PageShell";
import { DEFAULT_TIMEZONE } from "@/config/app";

type Reminder = { id: string; text: string; due_at: string; rrule: string | null; status: string };

export function RemindersView() {
  const [items, setItems] = useState<Reminder[] | null>(null);
  const [tz, setTz] = useState(DEFAULT_TIMEZONE);
  const [text, setText] = useState("");
  const [when, setWhen] = useState("");
  const [repeat, setRepeat] = useState("");
  const [err, setErr] = useState("");

  const load = useCallback(async () => {
    const supabase = createClient();
    const [{ data }, { data: p }] = await Promise.all([
      supabase.from("reminders").select("id, text, due_at, rrule, status").in("status", ["pending", "sent"]).order("due_at"),
      supabase.from("users").select("timezone").maybeSingle(),
    ]);
    setItems((data ?? []) as Reminder[]);
    if (p?.timezone) setTz(p.timezone);
  }, []);

  useEffect(() => { void load(); }, [load]);

  const fmt = (iso: string) =>
    new Intl.DateTimeFormat("en-GB", { weekday: "short", day: "numeric", month: "short", hour: "2-digit", minute: "2-digit", timeZone: tz }).format(new Date(iso));

  async function act(id: string, body: object) {
    await fetch(`/api/reminders/${id}/action`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
    void load();
  }

  async function add(e: React.FormEvent) {
    e.preventDefault();
    setErr("");
    if (!text.trim() || !when) return;
    const res = await fetch("/api/reminders", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ text, due_at: new Date(when).toISOString(), rrule: repeat || null }),
    });
    if (!res.ok) { setErr("I couldn't save that. Please check the time."); return; }
    setText(""); setWhen(""); setRepeat("");
    void load();
  }

  return (
    <div className="space-y-6">
      <Card>
        <h2 className="mb-3 text-xl">New reminder</h2>
        <form onSubmit={add} className="flex flex-col gap-3">
          <label className="sr-only" htmlFor="r-text">What to remember</label>
          <Input id="r-text" value={text} onChange={(e) => setText(e.target.value)} placeholder="What should I remind you about?" maxLength={300} />
          <label className="sr-only" htmlFor="r-when">When</label>
          <Input id="r-when" type="datetime-local" value={when} onChange={(e) => setWhen(e.target.value)} />
          <label className="sr-only" htmlFor="r-rep">Repeat</label>
          <select id="r-rep" value={repeat} onChange={(e) => setRepeat(e.target.value)} className="min-h-12 rounded-2xl border border-border bg-surface px-4">
            <option value="">Does not repeat</option>
            <option value="FREQ=DAILY">Every day</option>
            <option value="FREQ=WEEKLY">Every week</option>
          </select>
          <Button type="submit">Add reminder</Button>
          {err && <p role="alert" className="text-sm text-danger">{err}</p>}
        </form>
      </Card>

      {items === null ? (
        <p className="text-muted">Loading…</p>
      ) : items.length === 0 ? (
        <EmptyState message="No reminders. Nothing to hold in your head ☁️" />
      ) : (
        <ul className="space-y-3">
          {items.map((r) => (
            <li key={r.id}>
              <Card>
                <p className="text-lg font-semibold">{r.text}</p>
                <p className="text-muted">
                  {fmt(r.due_at)}{r.rrule ? " · repeats" : ""}{r.status === "sent" ? " · waiting for you" : ""}
                </p>
                <div className="mt-3 flex flex-wrap gap-2">
                  <Button onClick={() => act(r.id, { action: "done" })}>Done</Button>
                  <Button variant="secondary" onClick={() => act(r.id, { action: "snooze", minutes: 10 })}>10 min</Button>
                  <Button variant="secondary" onClick={() => act(r.id, { action: "snooze", minutes: 60 })}>1 hr</Button>
                  <Button variant="ghost" onClick={() => act(r.id, { action: "cancel" })}>Cancel</Button>
                </div>
              </Card>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
