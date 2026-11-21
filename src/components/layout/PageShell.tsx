import { Mascot } from "@/components/ui/Mascot";

export function PageShell({
  title,
  subtitle,
  children,
}: {
  title: string;
  subtitle?: string;
  children: React.ReactNode;
}) {
  return (
    <main className="fade-in mx-auto max-w-2xl px-4 pt-8 pb-10">
      <header className="mb-6">
        <h1 className="text-3xl">{title}</h1>
        {subtitle && <p className="mt-1 text-muted">{subtitle}</p>}
      </header>
      {children}
    </main>
  );
}

export function EmptyState({ message }: { message: string }) {
  return (
    <div className="flex flex-col items-center gap-3 py-12 text-center text-muted">
      <Mascot />
      <p>{message}</p>
    </div>
  );
}
