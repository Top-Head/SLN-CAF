import { CloudOff, TriangleAlert } from "lucide-react";

type SyncAware = { _sync?: string; _error?: string | null };

/** Marca um registo com alterações locais ainda não confirmadas pelo servidor. */
export function SyncBadge({ record }: { record: unknown }) {
  const { _sync, _error } = (record ?? {}) as SyncAware;
  if (_sync === "pending") {
    return (
      <span
        title="Guardado neste dispositivo; será enviado ao servidor quando houver ligação."
        className="ml-2 inline-flex items-center gap-1 rounded-sm bg-info-soft px-1.5 py-px align-middle text-[10px] font-medium text-info"
      >
        <CloudOff className="size-3" aria-hidden />
        Por sincronizar
      </span>
    );
  }
  if (_sync === "failed") {
    return (
      <span
        title={_error ?? "O servidor recusou esta alteração."}
        className="ml-2 inline-flex items-center gap-1 rounded-sm bg-negative-soft px-1.5 py-px align-middle text-[10px] font-medium text-negative"
      >
        <TriangleAlert className="size-3" aria-hidden />
        Recusado
      </span>
    );
  }
  return null;
}
