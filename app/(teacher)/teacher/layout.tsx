import { Header } from "@/components/shared/header";
import { SessionGuard } from "@/components/shared/session-guard";
import { Sidebar } from "@/components/shared/sidebar";

import { LaunchStatusCard } from "./_components/launch-status-card";

export default function TeacherLayout({ children }: { children: React.ReactNode }) {
  return (
    <SessionGuard>
      <div className="flex min-h-dvh w-full">
        <Sidebar role="teacher" footer={<LaunchStatusCard />} />
        <div className="flex min-w-0 flex-1 flex-col">
          <Header role="teacher" />
          <main
            id="conteudo"
            tabIndex={-1}
            className="w-full max-w-[1600px] flex-1 px-4 pt-5 pb-[max(2rem,env(safe-area-inset-bottom))] outline-none sm:px-6 sm:pt-7 lg:px-12"
          >
            {children}
          </main>
        </div>
      </div>
    </SessionGuard>
  );
}
