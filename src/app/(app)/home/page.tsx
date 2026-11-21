import { PageShell, EmptyState } from "@/components/layout/PageShell";
import { Card } from "@/components/ui/Card";
import { QuickAsk } from "@/components/chat/QuickAsk";
import { createClient } from "@/lib/supabase/server";
import { DEFAULT_TIMEZONE } from "@/config/app";

export const metadata = { title: "Home" };

export default async function HomePage() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  const { data: profile } = await supabase.from("users").select("name, timezone").eq("id", user!.id).maybeSingle();
  const tz = profile?.timezone ?? DEFAULT_TIMEZONE;

  const end = new Date(Date.now() + 24 * 3600_000).toISOString();
  const { data: today } = await supabase
    .from("reminders")
    .select("id, text, due_at")
    .in("status", ["pending", "sent"])
    .lt("due_at", end)
    .order("due_at")
    .limit(8);

  const first = profile?.name?.split(" ")[0];
  const time = (iso: string) =>
    new Intl.DateTimeFormat("en-GB", { hour: "2-digit", minute: "2-digit", timeZone: tz }).format(new Date(iso));

  return (
    <PageShell title={first ? `Hello, ${first}` : "Hello"} subtitle="Take it one gentle step at a time.">
      <div className="space-y-4">
        <Card><QuickAsk /></Card>
        <Card>
          <h2 className="mb-2 text-lg">Coming up</h2>
          {today?.length ? (
            <ul className="space-y-2">
              {today.map((r) => (
                <li key={r.id} className="flex justify-between gap-3">
                  <span>{r.text}</span>
                  <span className="text-muted">{time(r.due_at)}</span>
                </li>
              ))}
            </ul>
          ) : (
            <EmptyState message="Nothing to hold in your head right now ☁️" />
          )}
        </Card>
      </div>
    </PageShell>
  );
}
