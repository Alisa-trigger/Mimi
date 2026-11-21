import Link from "next/link";
import { APP_NAME } from "@/config/app";

export const metadata = { title: "Privacy Policy" };

// TODO: replace with your real contact address before publishing.
const CONTACT = "[add your contact email here]";

export default function Privacy() {
  return (
    <main className="mx-auto max-w-2xl space-y-5 px-6 py-12 leading-relaxed">
      <h1 className="text-3xl">Privacy Policy</h1>
      <p className="text-muted">Last updated: November 2026</p>

      <p>{APP_NAME} is a personal memory and reminder assistant. This page explains what it stores and who processes it.</p>

      <h2 className="text-xl">What we store</h2>
      <ul className="list-disc space-y-1 pl-6">
        <li>Your Google account name and email, used to sign you in.</li>
        <li>Your lists, reminders, notes, mood check-ins and the messages you send to {APP_NAME} (in the app or on WhatsApp).</li>
        <li>If you turn it on: trusted contacts you add (name, relationship, email, optional phone) and a log of alerts sent.</li>
        <li>Your notification subscription, WhatsApp number (only if you link it), and an encrypted Google token (only if you connect Google).</li>
      </ul>

      <h2 className="text-xl">Who processes it</h2>
      <ul className="list-disc space-y-1 pl-6">
        <li><b>Supabase</b>: database and sign-in.</li>
        <li><b>Vercel</b>: hosting.</li>
        <li><b>Groq</b>: your messages and voice notes are sent to Groq to be understood and transcribed.</li>
        <li><b>Google</b>: sign-in, and Tasks/Calendar if you connect them. Browser voice dictation may send audio to your browser vendor.</li>
        <li><b>Meta (WhatsApp)</b>: only if you use WhatsApp.</li>
        <li><b>Resend</b>: only to email a trusted contact, if you turn that on.</li>
      </ul>
      <p>We do not sell your data and do not use it for advertising or analytics.</p>

      <h2 className="text-xl">Trusted-contact alerts</h2>
      <p>These are off by default and only work after you add a person and switch them on. The email tells them you may need support; it never includes your messages or mood.</p>

      <h2 className="text-xl">Your control</h2>
      <p>Settings → <b>Delete all my data</b> permanently deletes your account and everything above. You can also disconnect Google, unlink WhatsApp, or turn off alerts at any time.</p>

      <h2 className="text-xl">Contact</h2>
      <p>{CONTACT}</p>

      <p className="pt-4"><Link href="/terms" className="underline">Terms of Service</Link> · <Link href="/" className="underline">Home</Link></p>
    </main>
  );
}
