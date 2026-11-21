import Link from "next/link";
import { APP_NAME } from "@/config/app";

export const metadata = { title: "Terms of Service" };

const CONTACT = "firstyearclassics11@gmail.com";

export default function Terms() {
  return (
    <main className="mx-auto max-w-2xl space-y-5 px-6 py-12 leading-relaxed">
      <h1 className="text-3xl">Terms of Service</h1>
      <p className="text-muted">Last updated: November 2026</p>

      <h2 className="text-xl">Not medical or emergency care</h2>
      <p>
        {APP_NAME} is a reminder and memory aid. It is <b>not</b> a medical device and does not provide medical advice, diagnosis,
        therapy or emergency services. If you are in danger or thinking about harming yourself, contact local emergency services or a
        crisis line right away. In Pakistan, the Umang helpline is 0311-7786264.
      </p>

      <h2 className="text-xl">Reminders can fail</h2>
      <p>
        Notifications depend on your device, network and settings, and on third-party services. {APP_NAME} is provided &ldquo;as is&rdquo;
        without warranty. Do not rely on it as your only way to remember anything critical, such as essential medication.
      </p>

      <h2 className="text-xl">Your account</h2>
      <p>You are responsible for your account and for the contacts you add. Only add people who agree to be contacted.</p>

      <h2 className="text-xl">Changes and contact</h2>
      <p>We may update these terms and the service. Questions: {CONTACT}</p>

      <p className="pt-4"><Link href="/privacy" className="underline">Privacy Policy</Link> · <Link href="/" className="underline">Home</Link></p>
    </main>
  );
}
