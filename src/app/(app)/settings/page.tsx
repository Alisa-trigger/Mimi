import { PageShell } from "@/components/layout/PageShell";
import { Card } from "@/components/ui/Card";
import { Button } from "@/components/ui/Button";
import { PushToggle } from "@/components/push/PushToggle";
import { WhatsAppLink } from "@/components/WhatsAppLink";
import { GoogleConnect } from "@/components/GoogleConnect";
import { SettingsForm } from "@/components/SettingsForm";
import { TrustedContacts } from "@/components/TrustedContacts";
import { DeleteAccount } from "@/components/DeleteAccount";

export const metadata = { title: "Settings" };

export default function Page() {
  return (
    <PageShell title="Settings" subtitle="Make Yaad feel like yours.">
      <div className="space-y-4">
        <Card><h2 className="mb-3 text-xl">Notifications</h2><PushToggle /></Card>
        <Card><h2 className="mb-3 text-xl">Reminders &amp; check-ins</h2><SettingsForm /></Card>
        <Card><h2 className="mb-3 text-xl">WhatsApp</h2><WhatsAppLink /></Card>
        <Card><h2 className="mb-3 text-xl">Google</h2><GoogleConnect /></Card>
        <Card><h2 className="mb-3 text-xl">Trusted contacts</h2><TrustedContacts /></Card>
        <Card>
          <h2 className="mb-3 text-xl">Your data</h2>
          <div className="flex flex-col items-start gap-3">
            <form action="/auth/signout" method="post"><Button type="submit" variant="ghost">Sign out</Button></form>
            <DeleteAccount />
          </div>
        </Card>
      </div>
    </PageShell>
  );
}
