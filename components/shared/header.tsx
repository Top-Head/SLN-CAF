"use client";

import { Bell, Menu } from "lucide-react";
import { usePathname } from "next/navigation";

import { MOBILE_NAV_ID, mobileNav, useMobileNavOpen } from "@/components/shared/mobile-nav";
import { SyncStatusIndicator } from "@/components/shared/offline/sync-status-indicator";
import { getPageTitle, roleFromPath, type Role } from "@/constants/navigation";
import { useAuth } from "@/hooks/auth/use-auth";
import type { User } from "@/types/user.types";

type HeaderProps = {
  user: User;
  hasNotifications?: boolean;
  role?: Role;
};

function getInitials(name: string) {
  const parts = name.trim().split(/\s+/);
  return (parts[0][0] + (parts.length > 1 ? parts[parts.length - 1][0] : ""))
    .toUpperCase();
}

export function Header({ user: fallbackUser, hasNotifications, role }: HeaderProps) {
  const { user: sessionUser } = useAuth();
  const user: User = sessionUser
    ? {
        name: sessionUser.name ?? sessionUser.nome ?? sessionUser.email,
        email: sessionUser.email,
      }
    : fallbackUser;
  const pathname = usePathname();
  const inferredRole: Role = role ?? roleFromPath(pathname);
  const title = getPageTitle(pathname, inferredRole);

  return (
    <header className="sticky top-0 z-30 flex h-16 shrink-0 items-center justify-between gap-3 border-b bg-background/95 px-4 backdrop-blur supports-[backdrop-filter]:bg-background/80 sm:px-6 lg:h-20 lg:gap-6 lg:border-b-0 lg:px-12">
      <div className="flex min-w-0 items-center gap-2">
        <MenuButton />
        <h1 className="truncate font-sans text-lg font-bold sm:text-xl lg:text-2xl">{title}</h1>
      </div>

      <div className="flex shrink-0 items-center gap-2 sm:gap-4 lg:gap-6">
        <SyncStatusIndicator />

        <button
          type="button"
          aria-label={hasNotifications ? "Notificações (há novidades)" : "Notificações"}
          className="relative flex size-10 items-center justify-center rounded-md text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
        >
          <Bell className="size-5 lg:size-6" strokeWidth={2} aria-hidden />
          {hasNotifications && (
            <span aria-hidden className="absolute top-2 right-2 size-2 rounded-full bg-primary ring-2 ring-background" />
          )}
        </button>

        <div className="flex items-center gap-3">
          <div
            aria-hidden
            className="flex size-9 items-center justify-center rounded-full border-2 border-gray-100 text-sm font-semibold text-muted-foreground lg:size-9.5 lg:text-[16px]"
          >
            {getInitials(user.name)}
          </div>
          <span className="sr-only sm:hidden">Sessão iniciada como {user.name}</span>
          <div className="hidden min-w-0 flex-col gap-0.5 xl:flex">
            <span className="max-w-48 truncate text-[16px] font-bold text-[#232631]">{user.name}</span>
            <span className="max-w-48 truncate text-[12px] font-normal text-muted-foreground">
              {user.email}
            </span>
          </div>
        </div>
      </div>
    </header>
  );
}

function MenuButton() {
  const open = useMobileNavOpen();
  return (
    <button
      type="button"
      onClick={mobileNav.toggle}
      aria-label="Abrir menu de navegação"
      aria-expanded={open}
      aria-controls={MOBILE_NAV_ID}
      className="-ml-2 flex size-10 shrink-0 items-center justify-center rounded-md text-foreground transition-colors hover:bg-muted lg:hidden"
    >
      <Menu className="size-5" aria-hidden />
    </button>
  );
}
