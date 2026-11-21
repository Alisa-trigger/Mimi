import { BottomNav } from "@/components/layout/BottomNav";
import { DueBanner } from "@/components/DueBanner";

export default function AppLayout({ children }: { children: React.ReactNode }) {
  return (
    <>
      <BottomNav />
      <div className="pl-[4.5rem]">
        <DueBanner />
        {children}
      </div>
    </>
  );
}
