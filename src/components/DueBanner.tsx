"use client";

import { useCallback, useEffect, useState } from "react";
import { createClient } from "@/lib/supabase/client";
import { Button } from "@/components/ui/Button";

type Due = { id: string; text: string };

/**
 * In-app fallback: if a reminder is due and unacknowledged, show it right here.
 * Works even when OS notifications are blocked or the cron tick isn't running.
 */
export function DueBanner() {
  const [due, setDue] = useState<Due[]>([]);

  const check = useCallback(async () => {
    const { data } = await createClient()
      .from("reminders")
      .select("id, text")
      .in("status", ["pending", "sent"])
      .lte("due_at", new Date().toISOString())
      .order("due_at")
      .limit(3);
    setDue((data ?? []) as Due[]);
  }, []);

  useEffect(() => {
    void check();
    const t = setInterval(() => void check(), 20_000);
    const onVis = () => document.visibilityState === "visible" && void check();
    document.addEventListener("visibilitychange", onVis);
    return () => {
      clearInterval(t);
      document.removeEventListener("visibilitychange", onVis);
    };
  }, [check]);

  async function act(id: string, body: object) {
    setDue((d) => d.filter((x) => x.id !== id));
    await fetch(`/api/reminders/${id}/action`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
    void check();
  }

  if (!due.length) return null;
  return (
    <div role="alert" className="sticky top-0 z-30 border-b border-border bg-bg px-3 py-3">
      <div className="mx-auto max-w-2xl space-y-2">
      {due.map((r) => (
        <div key={r.id} className="rounded-3xl border border-accent bg-surface p-4">
          <p className="text-sm text-muted">Just a gentle nudge</p>
          <p className="text-lg font-semibold">{r.text}</p>
          <div className="mt-3 flex flex-wrap gap-2">
            <Button onClick={() => act(r.id, { action: "done" })}>Done</Button>
            <Button variant="secondary" onClick={() => act(r.id, { action: "snooze", minutes: 10 })}>10 min</Button>
            <Button variant="secondary" onClick={() => act(r.id, { action: "snooze", minutes: 60 })}>1 hr</Button>
          </div>
        </div>
      ))}
      </div>
    </div>
  );
}
