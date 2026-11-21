import { PageShell } from "@/components/layout/PageShell";
import { RemindersView } from "@/components/RemindersView";

export const metadata = { title: "Reminders" };

export default function Page() {
  return (
    <PageShell title="Reminders" subtitle="Gentle nudges, right on time.">
      <RemindersView />
    </PageShell>
  );
}
