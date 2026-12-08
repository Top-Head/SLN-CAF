import { Sidebar } from "@/components/shared/sidebar";

import { LaunchStatusCard } from "./_components/launch-status-card";
import { TeacherHeader } from "./_components/teacher-header";

export default function TeacherLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="flex min-h-dvh w-full">
      <Sidebar role="teacher" footer={<LaunchStatusCard />} />
      <div className="flex min-w-0 flex-1 flex-col">
        <TeacherHeader />
        <main
          id="conteudo"
          tabIndex={-1}
          className="w-full max-w-[1600px] flex-1 px-4 pt-5 pb-[max(2rem,env(safe-area-inset-bottom))] outline-none sm:px-6 sm:pt-7 lg:px-12"
        >
          {children}
        </main>
      </div>
    </div>
  );
}
