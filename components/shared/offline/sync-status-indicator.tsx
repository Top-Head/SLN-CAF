"use client";

import { CloudCheck, CloudOff, RefreshCw, TriangleAlert } from "lucide-react";
import { useEffect, useState } from "react";

import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { useSyncStatus } from "@/hooks/offline/use-sync-status";
import { onOfflineEvent, syncEngine, type SyncQueueItem } from "@/lib/offline";
import { notify } from "@/lib/notify";
import { cn } from "@/lib/utils";
import { plural } from "@/lib/utils/format-date";

const ACTION_LABEL: Record<string, string> = {
  create: "Criar",
  update: "Editar",
  replace: "Editar",
  delete: "Eliminar",
};

function formatTime(iso: string | null) {
  if (!iso) return "nunca";
  return new Date(iso).toLocaleString("pt-PT", {
    day: "2-digit",
    month: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
  });
}

export function SyncStatusIndicator() {
  const status = useSyncStatus();
  const [failed, setFailed] = useState<SyncQueueItem[]>([]);
  const [open, setOpen] = useState(false);

  useEffect(() => {
    const offRejected = onOfflineEvent("rejected", ({ message }) => {
      notify.error(`Uma alteração foi recusada pelo servidor: ${message}`);
    });
    const offConflict = onOfflineEvent("conflict", () => {
      notify.warning(
        "Outra pessoa alterou este registo depois de si. Ficou a versão mais recente do servidor.",
      );
    });
    return () => {
      offRejected();
      offConflict();
    };
  }, []);

  useEffect(() => {
    if (!open) return;
    void syncEngine.failedItems().then(setFailed);
  }, [open, status.failed]);

  const tone = !status.online
    ? "offline"
    : status.failed > 0
      ? "failed"
      : status.pending > 0 || status.syncing
        ? "pending"
        : "ok";

  const label =
    tone === "offline"
      ? status.pending > 0
        ? `Offline · ${status.pending}`
        : "Offline"
      : tone === "failed"
        ? `${status.failed} recusada${status.failed === 1 ? "" : "s"}`
        : tone === "pending"
          ? status.pending > 0
            ? `A sincronizar · ${status.pending}`
            : "A sincronizar"
          : "Sincronizado";

  const Icon =
    tone === "offline" ? CloudOff : tone === "failed" ? TriangleAlert : tone === "pending" ? RefreshCw : CloudCheck;

  return (
    <DropdownMenu open={open} onOpenChange={setOpen}>
      <DropdownMenuTrigger
        data-tour="sincronizacao"
        aria-label={`Estado da sincronização: ${label}`}
        className={cn(
          "flex h-8 items-center gap-1.5 rounded-full px-3 text-xs font-medium transition-colors",
          tone === "offline" && "bg-neutral-soft text-neutral",
          tone === "failed" && "bg-negative-soft text-negative",
          tone === "pending" && "bg-info-soft text-info",
          tone === "ok" && "bg-positive-soft text-positive",
        )}
      >
        <Icon className={cn("size-4", tone === "pending" && status.syncing && "animate-spin")} aria-hidden />
        <span className="hidden md:inline">{label}</span>
      </DropdownMenuTrigger>

      <DropdownMenuContent align="end" className="w-80 p-4 text-[13px]">
        <p className="font-semibold">
          {status.online ? "Ligado ao servidor" : "Sem ligação ao servidor"}
        </p>
        <p className="mt-1 text-xs text-muted-foreground">
          {status.online
            ? "As alterações são guardadas neste dispositivo e enviadas logo a seguir."
            : "Pode continuar a trabalhar: as alterações ficam guardadas neste dispositivo e são enviadas quando a ligação voltar."}
        </p>

        <dl className="mt-3 grid grid-cols-2 gap-y-1 text-xs">
          <dt className="text-muted-foreground">Por enviar</dt>
          <dd className="text-right font-medium">{plural(status.pending, "alteração", "alterações")}</dd>
          <dt className="text-muted-foreground">Recusadas</dt>
          <dd className="text-right font-medium">{status.failed}</dd>
          <dt className="text-muted-foreground">Última atualização</dt>
          <dd className="text-right font-medium">{formatTime(status.lastSyncAt)}</dd>
        </dl>

        {failed.length > 0 && (
          <ul className="mt-3 max-h-40 space-y-1.5 overflow-y-auto rounded-md bg-negative-soft p-2 text-xs text-negative">
            {failed.map((item) => (
              <li key={item.id}>
                <span className="font-medium">
                  {ACTION_LABEL[item.action]} · {item.resource.replace(/_/g, " ")}
                </span>
                {item.lastError && <span className="block opacity-80">{item.lastError}</span>}
              </li>
            ))}
          </ul>
        )}

        <div className="mt-4 flex flex-wrap justify-end gap-2">
          {status.failed > 0 && (
            <>
              <button
                type="button"
                onClick={() => {
                  if (!window.confirm("Descartar as alterações recusadas e repor os dados do servidor?")) return;
                  void syncEngine.discardFailed().then(() => notify.info("Alterações recusadas descartadas."));
                }}
                className="h-8 rounded-md border px-3 text-xs transition-colors hover:bg-muted"
              >
                Descartar
              </button>
              <button
                type="button"
                onClick={() => void syncEngine.retryFailed()}
                className="h-8 rounded-md border px-3 text-xs transition-colors hover:bg-muted"
              >
                Tentar de novo
              </button>
            </>
          )}
          <button
            type="button"
            disabled={status.syncing}
            onClick={() => void syncEngine.sync({ pullAll: true })}
            className="flex h-8 items-center gap-1.5 rounded-md bg-primary px-3 text-xs font-medium text-primary-foreground transition-colors hover:bg-primary/90 disabled:opacity-50"
          >
            <RefreshCw className={cn("size-3.5", status.syncing && "animate-spin")} aria-hidden />
            Sincronizar agora
          </button>
        </div>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
