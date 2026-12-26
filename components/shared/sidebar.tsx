"use client";

import { ChevronDown, XIcon } from "lucide-react";
import Image from "next/image";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Dialog as DialogPrimitive } from "radix-ui";
import { useEffect } from "react";

import {
  getNavigation,
  isActiveRoute,
  type Role,
} from "@/constants/navigation";
import { useClassDirection } from "@/hooks/auth/use-directed-class";
import { logoSrc, useBrand } from "@/lib/brand/brand-store";
import { cn } from "@/lib/utils";

import { MOBILE_NAV_ID, mobileNav, useMobileNavOpen } from "./mobile-nav";
import { navGroups, useNavGroups } from "./nav-groups-state";
import { InstallAppButton } from "./pwa/install-app-dialog";

type SidebarProps = {
  role?: Role;
  footer?: React.ReactNode;
};

export function Sidebar({ role = "admin", footer }: SidebarProps) {
  const pathname = usePathname();
  const open = useMobileNavOpen();

  useEffect(() => {
    mobileNav.close();
  }, [pathname]);

  useEffect(() => {
    const desktop = window.matchMedia("(min-width: 1024px)");
    const onChange = (event: MediaQueryListEvent) => {
      if (event.matches) mobileNav.close();
    };
    desktop.addEventListener("change", onChange);
    return () => desktop.removeEventListener("change", onChange);
  }, []);

  return (
    <>
      <aside
        aria-label="Navegação principal"
        className="sticky top-0 hidden h-dvh w-72 shrink-0 flex-col overflow-y-auto bg-sidebar px-7 py-7 scrollbar-none lg:flex xl:w-72.5 xl:px-8.5"
      >
        <SidebarContent role={role} pathname={pathname} footer={footer} />
      </aside>

      <DialogPrimitive.Root open={open} onOpenChange={mobileNav.set}>
        <DialogPrimitive.Portal>
          <DialogPrimitive.Overlay className="fixed inset-0 z-50 bg-black/50 data-[state=closed]:animate-out data-[state=closed]:fade-out-0 data-[state=open]:animate-in data-[state=open]:fade-in-0 lg:hidden" />
          <DialogPrimitive.Content
            id={MOBILE_NAV_ID}
            aria-describedby={undefined}
            className="fixed inset-y-0 left-0 z-50 flex w-[min(20rem,86vw)] flex-col overflow-y-auto bg-sidebar px-6 pt-5 pb-[max(1.5rem,env(safe-area-inset-bottom))] shadow-xl outline-none scrollbar-none data-[state=closed]:animate-out data-[state=closed]:slide-out-to-left data-[state=open]:animate-in data-[state=open]:slide-in-from-left lg:hidden"
          >
            <DialogPrimitive.Title className="sr-only">
              Menu de navegação
            </DialogPrimitive.Title>
            <DialogPrimitive.Close
              aria-label="Fechar menu"
              className="absolute top-4 right-4 flex size-10 items-center justify-center rounded-md text-sidebar-foreground transition-colors hover:bg-sidebar-accent hover:text-white"
            >
              <XIcon className="size-5" />
            </DialogPrimitive.Close>
            <SidebarContent
              role={role}
              pathname={pathname}
              footer={footer}
              compact
            />
          </DialogPrimitive.Content>
        </DialogPrimitive.Portal>
      </DialogPrimitive.Root>
    </>
  );
}

function SidebarContent({
  role,
  pathname,
  footer,
  compact = false,
}: {
  role: Role;
  pathname: string;
  footer?: React.ReactNode;
  compact?: boolean;
}) {
  const brand = useBrand();
  const { isDirector } = useClassDirection();
  const navigation = getNavigation(role, { classDirector: role === "teacher" && isDirector });
  const saved = useNavGroups(role);
  const activeGroup = navigation.find((g) =>
    g.items.some((item) => isActiveRoute(pathname, item.href)),
  )?.label;

  useEffect(() => {
    if (activeGroup) navGroups.set(role, activeGroup, true);
  }, [role, activeGroup]);

  const isOpen = (label: string) =>
    saved[label] ?? (label === activeGroup || label === "Geral");

  return (
    <>
      <div data-tour="marca" className="flex items-center gap-3 pr-10 lg:pr-0">
        <span className="flex size-11 shrink-0 items-center justify-center rounded-lg bg-white p-1">
          <Image
            src={logoSrc(brand)}
            alt=""
            width={36}
            height={36}
            unoptimized={Boolean(brand.logo)}
            priority={!compact}
            className="size-9 object-contain"
          />
        </span>
        <div className="flex min-w-0 flex-col gap-1">
          <span className="truncate text-xl font-bold text-white">{brand.system_name}</span>
          <span className="truncate text-xs text-sidebar-muted">
            {brand.system_subtitle}
          </span>
        </div>
      </div>

      <nav
        aria-label="Menu"
        className={cn("flex flex-col gap-3", compact ? "pt-8" : "pt-12")}
      >
        {navigation.map((group) => {
          const open = isOpen(group.label);
          const id = `nav-${compact ? "m" : "d"}-${group.label}`;
          const hasActive = group.label === activeGroup;
          return (
            <div key={group.label} data-tour={`menu:${group.label}`} className="flex flex-col">
              <button
                type="button"
                id={`${id}-toggle`}
                aria-expanded={open}
                aria-controls={id}
                onClick={() => navGroups.set(role, group.label, !open)}
                className="group/nav flex h-8 items-center justify-between rounded-md pr-2 text-[10px] font-medium tracking-[0.8px] text-sidebar-muted uppercase transition-colors hover:text-white focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-sidebar-ring"
              >
                <span className="flex items-center gap-2">
                  {group.label}
                  {!open && hasActive && (
                    <span
                      aria-label="(página atual)"
                      className="size-1.5 rounded-full bg-sidebar-primary"
                    />
                  )}
                  {!open && (
                    <span className="font-normal tracking-normal normal-case">
                      · {group.items.length}
                    </span>
                  )}
                </span>
                <ChevronDown
                  aria-hidden
                  className={cn(
                    "size-3.5 transition-transform duration-200",
                    !open && "-rotate-90",
                  )}
                />
              </button>
              <div
                className={cn(
                  "grid transition-[grid-template-rows] duration-200 ease-out motion-reduce:transition-none",
                  open ? "grid-rows-[1fr]" : "grid-rows-[0fr]",
                )}
              >
                <ul
                  id={id}
                  aria-labelledby={`${id}-toggle`}
                  inert={!open}
                  className="flex min-h-0 flex-col gap-0.5 overflow-hidden pt-1"
                >
                  {group.items.map(({ title, href, icon: Icon }) => {
                    const active = isActiveRoute(pathname, href);

                    return (
                      <li key={href}>
                        <Link
                          href={href}
                          aria-current={active ? "page" : undefined}
                          onClick={() => mobileNav.close()}
                          className={cn(
                            "flex h-11 items-center gap-3 rounded-md px-4 text-[13px] whitespace-nowrap transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-sidebar-ring",
                            active
                              ? "bg-sidebar-primary font-medium text-sidebar-primary-foreground"
                              : "text-sidebar-foreground hover:bg-sidebar-accent hover:text-sidebar-accent-foreground",
                          )}
                        >
                          <Icon className="size-4 shrink-0" aria-hidden />
                          {title}
                        </Link>
                      </li>
                    );
                  })}
                </ul>
              </div>
            </div>
          );
        })}
      </nav>

      <div className="mt-auto flex flex-col gap-4 pt-10">
        <InstallAppButton className="flex h-11 items-center gap-3 rounded-md border border-sidebar-border px-4 text-[13px] text-sidebar-foreground transition-colors hover:bg-sidebar-accent hover:text-white" />
        {footer}
      </div>

      <span className="pt-4 text-[10px] text-sidebar-muted">
        {brand.institution_name}
      </span>
    </>
  );
}
