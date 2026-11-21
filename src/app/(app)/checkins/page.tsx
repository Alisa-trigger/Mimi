import { DateTime } from "luxon";
import { PageShell, EmptyState } from "@/components/layout/PageShell";
import { Card } from "@/components/ui/Card";
import { CheckinForm } from "@/components/CheckinForm";
import { MoodWeek, type DayMood } from "@/components/MoodWeek";
import { createClient } from "@/lib/supabase/server";
import { DEFAULT_TIMEZONE } from "@/config/app";

export const metadata = { title: "Check-ins" };

export default async function Page() {
  const supabase = await createClient();
  const { data: profile } = await supabase.from("users").select("timezone").maybeSingle();
  const tz = profile?.timezone ?? DEFAULT_TIMEZONE;
  const now = DateTime.now().setZone(tz);
  const since = now.startOf("day").minus({ days: 6 });

  const [{ data: checkins }, { data: prompts }] = await Promise.all([
    supabase.from("checkins").select("mood, text, created_at").gte("created_at", since.toUTC().toISO()!).order("created_at", { ascending: false }),
    supabase.from("checkin_prompts").select("id").is("responded_at", null).gte("sent_at", now.minus({ hours: 6 }).toUTC().toISO()!).limit(1),
  ]);

  const days: DayMood[] = Array.from({ length: 7 }, (_, i) => {
    const d = since.plus({ days: i });
    const moods = (checkins ?? [])
      .filter((c) => c.mood && DateTime.fromISO(c.created_at).setZone(tz).hasSame(d, "day"))
      .map((c) => c.mood as number);
    return { label: d.toFormat("ccc"), avg: moods.length ? moods.reduce((a, b) => a + b, 0) / moods.length : null };
  });

  return (
    <PageShell title="Check-ins" subtitle="A quiet moment to see how you are.">
      <div className="space-y-4">
        <Card><CheckinForm prompted={!!prompts?.length} /></Card>
        <Card>
          <h2 className="mb-3 text-xl">This week</h2>
          {checkins?.length ? <MoodWeek days={days} /> : <EmptyState message="Your week will show up here after your first check-in ☁️" />}
        </Card>
      </div>
    </PageShell>
  );
}
