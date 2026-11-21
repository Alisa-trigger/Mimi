import { Mascot } from "@/components/ui/Mascot";
import { APP_NAME } from "@/config/app";
import { GoogleButton } from "./GoogleButton";

export const metadata = { title: "Sign in" };

export default async function LoginPage({
  searchParams,
}: {
  searchParams: Promise<{ error?: string }>;
}) {
  const { error } = await searchParams;
  return (
    <main className="fade-in mx-auto flex min-h-dvh max-w-md flex-col items-center justify-center gap-6 px-6 text-center">
      <Mascot size={120} />
      <h1 className="text-4xl">{APP_NAME}</h1>
      <p className="text-muted">Sign in so your lists and reminders are always with you.</p>
      {error && (
        <p role="alert" className="rounded-xl bg-accent-soft px-4 py-2 text-sm">
          That didn&apos;t work. Please try once more.
        </p>
      )}
      <GoogleButton />
    </main>
  );
}
