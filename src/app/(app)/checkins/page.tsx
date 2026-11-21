import { PageShell, EmptyState } from "@/components/layout/PageShell";

export const metadata = { title: "Check-ins" };

export default function Page() {
  return (
    <PageShell title="Check-ins" subtitle="A quiet moment to see how you are.">
      <EmptyState message="Check-ins arrive in Phase 6." />
    </PageShell>
  );
}
