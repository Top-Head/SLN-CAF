"use client";

import "driver.js/dist/driver.css";
import "./tour.css";

import { CircleHelp, Compass, FileQuestion } from "lucide-react";
import { usePathname } from "next/navigation";
import { useCallback, useEffect } from "react";

import { navGroups } from "@/components/shared/nav-groups-state";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { getNavigation, type Role } from "@/constants/navigation";
import { useAuth } from "@/hooks/auth/use-auth";
import { useClassDirection } from "@/hooks/auth/use-directed-class";
import { notify } from "@/lib/notify";
import { installApp, useInstallState } from "@/lib/pwa/install";
import { preloadTour, startTour, stopTour } from "@/lib/tour/engine";
import { generalTour } from "@/lib/tour/general-tour";
import { getPageTour } from "@/lib/tour/page-tours";
import { hasSeenTour, markTourSeen } from "@/lib/tour/seen";
import type { TourStep } from "@/lib/tour/types";

const HOME: Record<Role, string> = { admin: "/dashboard", teacher: "/teacher/dashboard" };
const MENU_TRANSITION_MS = 250;
const AUTO_START_MS = 1000;

const wait = (ms: number) => new Promise((resolve) => window.setTimeout(resolve, ms));

async function run(steps: TourStep[], options?: Parameters<typeof startTour>[1]) {
  try {
    return await startTour(steps, options);
  } catch {
    notify.error("Não foi possível abrir o guia. Verifique a ligação e tente de novo.");
    return false;
  }
}

export function TourButton({ role }: { role: Role }) {
  const pathname = usePathname();
  const { user, hydrated, status } = useAuth();
  const direction = useClassDirection();
  const install = useInstallState();

  const ready = hydrated && status === "authenticated";
  const userId = user?.id ? String(user.id) : "";
  const name = (user?.name || user?.nome || "").split(" ")[0];
  const pageTour = getPageTour(pathname);
  const isDirector = role === "teacher" && direction.isDirector;

  const startGeneral = useCallback(async () => {
    const mobile = !window.matchMedia("(min-width: 1024px)").matches;
    const saved = navGroups.snapshot(role);
    if (!mobile) {
      getNavigation(role, { classDirector: isDirector }).forEach((group) => navGroups.set(role, group.label, true));
      await wait(MENU_TRANSITION_MS);
    }
    const started = await run(generalTour({ role, isDirector, mobile, name }), {
      scroll: "nearest",
      onEnd: () => {
        navGroups.restore(role, saved);
        if (userId) markTourSeen(userId, role);
        window.setTimeout(installApp.openFirstTime);
      },
    });
    if (!started) navGroups.restore(role, saved);
  }, [role, isDirector, name, userId]);

  useEffect(() => stopTour, [pathname, ready]);

  useEffect(() => {
    if (ready) preloadTour();
  }, [ready]);

  const canAutoStart =
    ready &&
    userId !== "" &&
    pathname === HOME[role] &&
    install.ready &&
    !install.modalOpen &&
    (role === "admin" || !direction.loading);

  useEffect(() => {
    if (!canAutoStart || hasSeenTour(userId, role)) return;
    const timer = window.setInterval(() => {
      if (hasSeenTour(userId, role)) return window.clearInterval(timer);
      if (document.querySelector("[role=dialog], [role=menu]")) return;
      window.clearInterval(timer);
      void startGeneral();
    }, AUTO_START_MS);
    return () => window.clearInterval(timer);
  }, [canAutoStart, userId, role, startGeneral]);

  const startPage = async () => {
    if (!pageTour) return;
    await wait(MENU_TRANSITION_MS);
    if (window.location.pathname === pathname) await run(pageTour);
  };

  return (
    <DropdownMenu>
      <DropdownMenuTrigger
        data-tour="ajuda"
        aria-label="Ajuda"
        className="flex size-9 items-center justify-center rounded-md text-muted-foreground transition-colors hover:bg-muted hover:text-foreground data-[state=open]:bg-muted sm:size-10"
      >
        <CircleHelp className="size-5 lg:size-6" strokeWidth={2} aria-hidden />
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-60 p-2">
        {pageTour && (
          <DropdownMenuItem onSelect={() => void startPage()} className="gap-2.5 px-3 py-2.5 text-[13px]">
            <FileQuestion className="size-4 text-muted-foreground" />
            Explicar esta página
          </DropdownMenuItem>
        )}
        <DropdownMenuItem
          onSelect={() => void wait(MENU_TRANSITION_MS).then(startGeneral)}
          className="gap-2.5 px-3 py-2.5 text-[13px]"
        >
          <Compass className="size-4 text-muted-foreground" />
          Visita geral ao sistema
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
