"use client";

import { BellOff, BellRing, Smartphone } from "lucide-react";
import { useEffect, useState } from "react";

import { currentAccessToken } from "@/components/shared/resource/resource-manager";
import { notify } from "@/lib/notify";
import { currentSubscription, disablePush, enablePush, pushSupport, type PushSupport } from "@/lib/pwa/push";
import { sendTestPush } from "@/services/notifications";

type State = { support: PushSupport; active: boolean; blocked: boolean; ready: boolean };

const linkClass =
  "rounded-md px-2 py-1 text-xs font-medium text-primary transition-colors hover:bg-accent disabled:opacity-50";

export function PushToggle() {
  const [state, setState] = useState<State>({ support: "unsupported", active: false, blocked: false, ready: false });
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    let alive = true;
    const support = pushSupport();
    const blocked = support === "supported" && Notification.permission === "denied";
    void currentSubscription()
      .catch(() => null)
      .then((subscription) => {
        if (alive) setState({ support, blocked, active: subscription !== null, ready: true });
      });
    return () => {
      alive = false;
    };
  }, []);

  async function run(action: () => Promise<unknown>, success: string, active: boolean) {
    setBusy(true);
    try {
      await action();
      setState((current) => ({ ...current, active, blocked: false }));
      notify.success(success);
    } catch (cause) {
      if (typeof Notification !== "undefined" && Notification.permission === "denied") {
        setState((current) => ({ ...current, blocked: true }));
      }
      notify.error(cause, "Não foi possível alterar as notificações deste dispositivo.");
    } finally {
      setBusy(false);
    }
  }

  async function test() {
    setBusy(true);
    try {
      await sendTestPush(currentAccessToken());
      notify.success("Notificação de teste enviada. Feche ou minimize a app para a ver chegar.");
    } catch (cause) {
      notify.error(cause, "Não foi possível enviar a notificação de teste.");
    } finally {
      setBusy(false);
    }
  }

  if (!state.ready || state.support === "unsupported") return null;

  const { icon: Icon, title, description } =
    state.support === "ios-needs-install"
      ? {
          icon: Smartphone,
          title: "Receber avisos no iPhone",
          description: "Instale a app no ecrã principal (Partilhar → Adicionar ao ecrã principal) para os activar.",
        }
      : state.blocked
        ? {
            icon: BellOff,
            title: "Notificações bloqueadas",
            description: "Permita as notificações nas definições do site deste browser.",
          }
        : state.active
          ? {
              icon: BellRing,
              title: "Avisos activos neste dispositivo",
              description: "Chegam com som, mesmo com a app fechada.",
            }
          : {
              icon: BellOff,
              title: "Avisos com a app fechada",
              description: "Active para receber os avisos com som neste dispositivo.",
            };

  return (
    <div className="flex items-start gap-3 border-t px-4 py-3">
      <span className="mt-0.5 flex size-8 shrink-0 items-center justify-center rounded-full bg-accent text-primary">
        <Icon className="size-4" aria-hidden />
      </span>
      <div className="flex min-w-0 flex-1 flex-col gap-1">
        <span className="text-[13px] font-medium">{title}</span>
        <span className="text-[11px] text-muted-foreground">{description}</span>
        {state.support === "supported" && !state.blocked && (
          <div className="-ml-2 flex flex-wrap items-center gap-1">
            {state.active ? (
              <>
                <button type="button" disabled={busy} onClick={() => void test()} className={linkClass}>
                  Enviar teste
                </button>
                <button
                  type="button"
                  disabled={busy}
                  onClick={() =>
                    void run(() => disablePush(currentAccessToken()), "Avisos desactivados neste dispositivo.", false)
                  }
                  className={linkClass.replace("text-primary", "text-muted-foreground")}
                >
                  Desactivar
                </button>
              </>
            ) : (
              <button
                type="button"
                disabled={busy}
                onClick={() =>
                  void run(() => enablePush(currentAccessToken()), "Avisos activados neste dispositivo.", true)
                }
                className={linkClass}
              >
                {busy ? "A activar…" : "Activar"}
              </button>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
