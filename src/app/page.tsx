import Link from "next/link";
import { Mascot } from "@/components/ui/Mascot";
import { Card } from "@/components/ui/Card";
import { APP_NAME, APP_TAGLINE } from "@/config/app";
import { WaitlistForm } from "./WaitlistForm";

export default function Landing() {
  return (
    <main className="fade-in mx-auto max-w-xl px-6 py-14">
      <div className="flex flex-col items-center gap-4 text-center">
        <Mascot size={120} />
        <h1 className="text-5xl">{APP_NAME}</h1>
        <p className="text-xl text-muted">{APP_TAGLINE}</p>
        <p>
          Tell {APP_NAME} what to remember, in English or Roman Urdu, by text or voice.
          It keeps your lists, nudges you at the right time, and checks in gently.
        </p>
        <Link
          href="/login"
          className="inline-flex min-h-12 items-center rounded-2xl bg-primary px-8 font-semibold text-primary-fg"
        >
          Open {APP_NAME}
        </Link>
      </div>

      <Card className="mt-12">
        <h2 className="text-2xl">Join the Pro waitlist</h2>
        <p className="mt-1 mb-4 text-muted">
          A native mobile app and Pro features are coming if people love {APP_NAME}. Leave your email and we&apos;ll tell you first.
        </p>
        <WaitlistForm />
      </Card>
      <p className="mt-10 text-center text-sm text-muted">
        <Link href="/privacy" className="underline">Privacy</Link> · <Link href="/terms" className="underline">Terms</Link>
      </p>
    </main>
  );
}
