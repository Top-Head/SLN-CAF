"use client";

import { AlertTriangle, Bell, CheckCheck, CircleCheck, Info, OctagonAlert, type LucideIcon } from "lucide-react";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useRef, useState } from "react";

import { currentAccessToken } from "@/components/shared/resource/resource-manager";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { notify } from "@/lib/notify";
import { playNotificationSound, unlockNotificationSound } from "@/lib/pwa/notification-sound";
import { enablePush, syncPush } from "@/lib/pwa/push";
import { cn } from "@/lib/utils";
import {
  getNotifications,
  markAllNotificationsRead,
  markNotificationRead,
  type AppNotification,
  type NotificationLevel,
} from "@/services/notifications";

import { PushToggle } from "./push-toggle";

const REFRESH_MS = 60_000;

const LEVELS: Record<NotificationLevel, { icon: LucideIcon; className: string }> = {
  info: { icon: Info, className: "bg-info-soft text-info" },
  success: { icon: CircleCheck, className: "bg-positive-soft text-positive" },
  warning: { icon: AlertTriangle, className: "bg-pending-soft text-pending" },
  danger: { icon: OctagonAlert, className: "bg-negative-soft text-negative" },
};

function timeAgo(iso: string, now: number) {
  const minutes = Math.max(0, Math.round((now - new Date(iso).getTime()) / 60_000));
  if (minutes < 1) return "agora";
  if (minutes < 60) return `há ${minutes} min`;
  const hours = Math.round(minutes / 60);
  if (hours < 24) return `há ${hours} h`;
  const days = Math.round(hours / 24);
  if (days === 1) return "ontem";
  if (days < 7) return `há ${days} dias`;
  return new Date(iso).toLocaleDateString("pt-PT", { day: "2-digit", month: "2-digit" });
}

type State = { items: AppNotification[]; unread: number; now: number; loaded: boolean };

export function NotificationBell() {
  const router = useRouter();
  const [state, setState] = useState<State>({ items: [], unread: 0, now: 0, loaded: false });
  const [open, setOpen] = useState(false);
  const seen = useRef<Set<string> | null>(null);

  const load = useCallback(async () => {
    if (typeof document !== "undefined" && document.visibilityState === "hidden") return;
    try {
      const data = await getNotifications(currentAccessToken());
      if (seen.current) {
        const fresh = data.results.find((n) => !n.read && !seen.current!.has(n.id));
        if (fresh) {
          playNotificationSound();
          notify.info(fresh.title);
        }
      }
      seen.current = new Set(data.results.map((n) => n.id));
      setState({ items: data.results, unread: data.unread_count, now: Date.now(), loaded: true });
    } catch {
      setState((current) => ({ ...current, loaded: true }));
    }
  }, []);

  useEffect(() => {
    const first = window.setTimeout(() => void load(), 0);
    const timer = window.setInterval(() => void load(), REFRESH_MS);
    const onFocus = () => void load();
    const onMessage = (event: MessageEvent) => {
      if (event.data?.type === "notification") void load();
      if (event.data?.type === "push-resubscribe" && Notification.permission === "granted") {
        void enablePush(currentAccessToken()).catch(() => undefined);
      }
    };
    window.addEventListener("focus", onFocus);
    window.addEventListener("pointerdown", unlockNotificationSound, { once: true });
    navigator.serviceWorker?.addEventListener("message", onMessage);
    void syncPush(currentAccessToken()).catch(() => undefined);
    return () => {
      window.clearTimeout(first);
      window.clearInterval(timer);
      window.removeEventListener("focus", onFocus);
      window.removeEventListener("pointerdown", unlockNotificationSound);
      navigator.serviceWorker?.removeEventListener("message", onMessage);
    };
  }, [load]);

  function markRead(ids: string[]) {
    setState((current) => ({
      ...current,
      unread: Math.max(0, current.unread - current.items.filter((n) => !n.read && ids.includes(n.id)).length),
      items: current.items.map((n) => (ids.includes(n.id) ? { ...n, read: true } : n)),
    }));
  }

  function openNotification(notification: AppNotification) {
    if (!notification.read) {
      markRead([notification.id]);
      void markNotificationRead(notification.id, currentAccessToken()).catch(() => undefined);
    }
    if (notification.link.startsWith("/")) router.push(notification.link);
  }

  function readAll() {
    markRead(state.items.map((n) => n.id));
    setState((current) => ({ ...current, unread: 0 }));
    void markAllNotificationsRead(currentAccessToken()).catch(() => undefined);
  }

  const { items, unread, now } = state;

  return (
    <DropdownMenu
      open={open}
      onOpenChange={(next) => {
        setOpen(next);
        if (next) void load();
      }}
    >
      <DropdownMenuTrigger asChild>
        <button
          data-tour="notificacoes"
          type="button"
          aria-label={unread > 0 ? `Notificações (${unread} por ler)` : "Notificações"}
          className="relative flex size-10 items-center justify-center rounded-md text-muted-foreground transition-colors hover:bg-muted hover:text-foreground data-[state=open]:bg-muted"
        >
          <Bell className="size-5 lg:size-6" strokeWidth={2} aria-hidden />
          {unread > 0 && (
            <span
              aria-hidden
              className="absolute top-1 right-1 flex h-4 min-w-4 items-center justify-center rounded-full bg-primary px-1 text-[10px] leading-none font-semibold text-primary-foreground ring-2 ring-background"
            >
              {unread > 9 ? "9+" : unread}
            </span>
          )}
        </button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" sideOffset={8} className="w-[min(380px,calc(100vw-1.5rem))] p-0">
        <div className="flex items-center justify-between gap-3 border-b px-4 py-3">
          <div className="flex flex-col">
            <span className="text-sm font-semibold">Notificações</span>
            <span className="text-[11px] text-muted-foreground">
              {unread > 0 ? `${unread} por ler` : "Está tudo lido"}
            </span>
          </div>
          {unread > 0 && (
            <button
              type="button"
              onClick={readAll}
              className="flex items-center gap-1.5 rounded-md px-2 py-1 text-xs font-medium text-primary transition-colors hover:bg-accent"
            >
              <CheckCheck className="size-3.5" aria-hidden />
              Marcar todas como lidas
            </button>
          )}
        </div>
        <div className="max-h-[min(420px,70vh)] overflow-y-auto p-1">
          {items.length === 0 ? (
            <p className="px-4 py-10 text-center text-xs text-muted-foreground">
              {state.loaded ? "Sem notificações por agora." : "A carregar…"}
            </p>
          ) : (
            items.map((n) => {
              const { icon: Icon, className } = LEVELS[n.level] ?? LEVELS.info;
              return (
                <DropdownMenuItem
                  key={n.id}
                  onSelect={() => openNotification(n)}
                  className={cn(
                    "flex cursor-pointer items-start gap-3 rounded-md px-3 py-2.5",
                    !n.read && "bg-accent/40",
                  )}
                >
                  <span className={cn("mt-0.5 flex size-8 shrink-0 items-center justify-center rounded-full", className)}>
                    <Icon className="size-4" aria-hidden />
                  </span>
                  <span className="flex min-w-0 flex-1 flex-col gap-0.5">
                    <span className="flex items-start justify-between gap-2">
                      <span className={cn("text-[13px] leading-snug", !n.read ? "font-semibold" : "font-medium")}>
                        {n.title}
                      </span>
                      {!n.read && <span aria-label="Por ler" className="mt-1.5 size-2 shrink-0 rounded-full bg-primary" />}
                    </span>
                    {n.message && (
                      <span className="line-clamp-4 text-xs whitespace-pre-line text-muted-foreground">{n.message}</span>
                    )}
                    <span className="text-[11px] text-muted-foreground">{timeAgo(n.created_at, now)}</span>
                  </span>
                </DropdownMenuItem>
              );
            })
          )}
        </div>
        <PushToggle />
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
