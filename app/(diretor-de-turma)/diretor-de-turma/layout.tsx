import { Header } from "@/components/shared/header";
import { Sidebar } from "@/components/shared/sidebar";
import type { User } from "@/types/user.types";

import { ReadOnlyCard } from "./_components/read-only-card";

const currentUser: User = {
  name: "Paulo Sanguli",
  email: "paulo.sanguli@caf.ao",
};

export default function DirectorLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="flex min-h-dvh w-full">
      <Sidebar role="director" footer={<ReadOnlyCard />} />
      <div className="flex min-w-0 flex-1 flex-col">
        <Header user={currentUser} hasNotifications role="director" />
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
