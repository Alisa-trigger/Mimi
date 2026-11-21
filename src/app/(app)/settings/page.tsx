import { PageShell } from "@/components/layout/PageShell";
import { Card } from "@/components/ui/Card";
import { Button } from "@/components/ui/Button";
import { WhatsAppLink } from "@/components/WhatsAppLink";
import { PushToggle } from "@/components/push/PushToggle";

export const metadata = { title: "Settings" };

export default function Page() {
  return (
    <PageShell title="Settings" subtitle="Make Yaad feel like yours.">
      <div className="space-y-4">
        <Card>
          <h2 className="mb-3 text-xl">Notifications</h2>
          <PushToggle />
        </Card>
        <Card>
          <h2 className="mb-3 text-xl">WhatsApp</h2>
          <WhatsAppLink />
        </Card>
        <Card>
          <p className="mb-4 text-muted">Check-in times, Google, WhatsApp and trusted contacts will appear here in later phases.</p>
          <form action="/auth/signout" method="post">
            <Button type="submit" variant="ghost">Sign out</Button>
          </form>
        </Card>
      </div>
    </PageShell>
  );
}
