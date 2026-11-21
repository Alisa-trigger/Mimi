import { PageShell } from "@/components/layout/PageShell";
import { ListsView } from "@/components/ListsView";

export const metadata = { title: "Lists" };

export default function Page() {
  return (
    <PageShell title="Lists" subtitle="Everything you need to pick up.">
      <ListsView />
    </PageShell>
  );
}
