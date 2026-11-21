"use client";

import { useEffect, useState } from "react";
import { createClient } from "@/lib/supabase/client";
import { Button } from "@/components/ui/Button";
import { DEFAULT_CHECKIN_TIMES, DEFAULT_RENOTIFY_MINUTES, DEFAULT_TIMEZONE } from "@/config/app";

const ZONES = ["Asia/Karachi", "Asia/Dubai", "Asia/Riyadh", "Europe/London", "America/New_York", "America/Los_Angeles", "Asia/Kolkata", "UTC"];
const sel = "min-h-12 rounded-2xl border border-border bg-surface px-4";

export function SettingsForm() {
  const [tz, setTz] = useState(DEFAULT_TIMEZONE);
  const [t1, setT1] = useState(DEFAULT_CHECKIN_TIMES[0]);
  const [t2, setT2] = useState(DEFAULT_CHECKIN_TIMES[1]);
  const [renotify, setRenotify] = useState(DEFAULT_RENOTIFY_MINUTES);
  const [msg, setMsg] = useState("");

  useEffect(() => {
    createClient().from("users").select("timezone, checkin_times, renotify_minutes").maybeSingle().then(({ data }) => {
      if (!data) return;
      setTz(data.timezone); setT1(data.checkin_times?.[0] ?? ""); setT2(data.checkin_times?.[1] ?? ""); setRenotify(data.renotify_minutes);
    });
  }, []);

  async function save() {
    const supabase = createClient();
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) return;
    const times = [t1, t2].filter((t) => /^\d{2}:\d{2}$/.test(t));
    const { error } = await supabase.from("users").update({ timezone: tz, checkin_times: times, renotify_minutes: renotify }).eq("id", user.id);
    setMsg(error ? "Couldn't save. Please try again." : "Saved ✓");
  }

  return (
    <div className="flex flex-col gap-4">
      <label className="flex flex-col gap-1">Timezone
        <select className={sel} value={tz} onChange={(e) => setTz(e.target.value)}>
          {(ZONES.includes(tz) ? ZONES : [tz, ...ZONES]).map((z) => <option key={z}>{z}</option>)}
        </select>
      </label>
      <div className="grid grid-cols-2 gap-3">
        <label className="flex flex-col gap-1">Check-in 1
          <input type="time" className={sel} value={t1} onChange={(e) => setT1(e.target.value)} />
        </label>
        <label className="flex flex-col gap-1">Check-in 2
          <input type="time" className={sel} value={t2} onChange={(e) => setT2(e.target.value)} />
        </label>
      </div>
      <p className="-mt-2 text-sm text-muted">Clear a time to skip that check-in.</p>
      <label className="flex flex-col gap-1">Nudge me again after
        <select className={sel} value={renotify} onChange={(e) => setRenotify(Number(e.target.value))}>
          {[5, 10, 15, 30, 60].map((m) => <option key={m} value={m}>{m} minutes</option>)}
        </select>
      </label>
      <Button onClick={save}>Save</Button>
      {msg && <p role="status" className="text-sm text-muted">{msg}</p>}
    </div>
  );
}
