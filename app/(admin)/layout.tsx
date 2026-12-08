import { Header } from "@/components/shared/header";
import { Sidebar } from "@/components/shared/sidebar";
import type { User } from "@/types/user.types";

const currentUser: User = {
  name: "Edilson Capo",
  email: "edilsoncapo@gmail.com",
};

export default function DashboardLayout({ children }: LayoutProps<"/">) {
  return (
    <div className="flex min-h-dvh w-full">
      <Sidebar />
      <div className="flex min-w-0 flex-1 flex-col">
        <Header user={currentUser} hasNotifications />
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
