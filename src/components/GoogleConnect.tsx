"use client";

import { useEffect, useState } from "react";
import { Button } from "@/components/ui/Button";

type S = { configured: boolean; connected: boolean; calendar: boolean };

export function GoogleConnect() {
  const [s, setS] = useState<S | null>(null);
  const load = () => fetch("/api/google/status").then((r) => r.json()).then(setS).catch(() => {});
  useEffect(() => { void load(); }, []);

  async function setCalendar(calendar: boolean) {
    setS((x) => x && { ...x, calendar });
    await fetch("/api/google/status", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ calendar }) });
  }
  async function disconnect() {
    await fetch("/api/google/status", { method: "DELETE" });
    void load();
  }

  if (!s) return <p className="text-muted">Checking…</p>;
  if (!s.configured) return <p className="text-muted">Google sync isn&apos;t set up on this server yet (see SETUP.md).</p>;
  if (!s.connected)
    return (
      <div className="space-y-3">
        <p className="text-muted">Your reminders will also appear in Google Tasks, and are marked done there when you finish them here.</p>
        <a href="/api/google/connect" className="inline-flex min-h-12 items-center rounded-2xl bg-primary px-6 font-semibold text-primary-fg">Connect Google</a>
      </div>
    );
  return (
    <div className="space-y-3">
      <p>Connected to Google Tasks ✓</p>
      <label className="flex min-h-12 cursor-pointer items-center gap-3">
        <input type="checkbox" checked={s.calendar} onChange={(e) => setCalendar(e.target.checked)} className="size-6 accent-(--primary)" />
        <span>Also add reminders to Google Calendar</span>
      </label>
      <Button variant="ghost" onClick={disconnect}>Disconnect</Button>
    </div>
  );
}
