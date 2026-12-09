import { IdleGuard } from "@/components/shell/idle-guard";
import { TopNav } from "@/components/shell/top-nav";

export default function AppLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="flex min-h-dvh flex-col overflow-x-clip bg-canvas">
      <TopNav />
      <main id="main" tabIndex={-1} className="mx-auto w-full max-w-[1440px] flex-1 px-4 pb-12 pt-6 focus:outline-none md:px-9">
        {children}
      </main>
      <IdleGuard />
    </div>
  );
}
