import { Check, Info } from "lucide-react";
import Link from "next/link";

import { TONES } from "@/components/shared/tone";
import { cn } from "@/lib/utils";
import { formatDateTime } from "@/lib/utils/format-date";
import type { AuditLog } from "@/services/audit-logs";

import { shortDate } from "../_lib/period-status";

export const RULES = [
  "O período geral vale para todas as turmas-disciplinas do trimestre.",
  "Um prazo individual (por disciplina, classe, professor ou turma-disciplina) substitui o geral no seu âmbito; se vários se aplicam, vale o mais específico.",
  "Fora do prazo, os professores deixam de poder lançar, alterar ou apagar notas, também quando sincronizam notas guardadas offline.",
  "Bloquear os lançamentos trava todos os professores, mesmo com prazos ativos.",
  "A direcção pode corrigir notas fora do prazo, na folha de lançamento.",
];

/** Frase legível de uma entrada da auditoria sobre trimestres ou prazos. */
export function describeLog(log: AuditLog): string | null {
  if (log.status_code !== null && log.status_code >= 300) return null;
  const c = (log.changes && typeof log.changes === "object" ? log.changes : {}) as Record<string, unknown>;
  const date = (key: string) => (typeof c[key] === "string" ? shortDate(c[key] as string) : null);

  if (log.entity === "trimester") {
    if (log.action === "CREATE") return "criou um trimestre";
    if (log.action === "DELETE") return "eliminou um trimestre";
    if ("lancamento_bloqueado" in c) {
      return c.lancamento_bloqueado ? "bloqueou os lançamentos de notas" : "desbloqueou os lançamentos de notas";
    }
    if ("data_inicio" in c || "data_fim" in c) {
      return c.data_inicio || c.data_fim
        ? `definiu o período geral: ${date("data_inicio") ?? "—"} – ${date("data_fim") ?? "—"}`
        : "retirou as datas do período geral";
    }
    if (c.status === "FECHADO") return "fechou um trimestre";
    if (c.status === "ABERTO") return "reabriu um trimestre";
    return "alterou um trimestre";
  }

  if (log.action === "CREATE") {
    return `definiu um prazo individual: ${date("data_inicio") ?? "—"} – ${date("data_fim") ?? "—"}`;
  }
  if (log.action === "DELETE") return "eliminou um prazo individual";
  if (c.encerrado === true) return "encerrou um prazo individual";
  if (c.encerrado === false) {
    return date("data_fim") ? `reabriu um prazo individual até ${date("data_fim")}` : "reabriu um prazo individual";
  }
  if ("data_fim" in c && !("data_inicio" in c)) return `alterou o fim de um prazo para ${date("data_fim")}`;
  if ("data_inicio" in c && !("data_fim" in c)) return `antecipou a abertura de um prazo para ${date("data_inicio")}`;
  return "alterou um prazo individual";
}

const initials = (name: string) =>
  name
    .split(/[\s._@-]+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase())
    .join("") || "?";

export function HistoryAndRules({ events, loading }: { events: AuditLog[]; loading: boolean }) {
  const items = events
    .map((log) => ({ log, text: describeLog(log) }))
    .filter((e): e is { log: AuditLog; text: string } => e.text !== null)
    .slice(0, 5);

  return (
    <div className="grid grid-cols-1 gap-6 lg:grid-cols-[minmax(0,1fr)_400px]">
      <section className="flex flex-col gap-3.5 rounded-lg border bg-card px-6 py-5">
        <div className="flex items-center gap-4">
          <h2 className="flex-1 font-sans text-[15px] font-semibold">Histórico recente</h2>
          <Link href="/historico-de-alteracoes" className="text-[13px] font-medium text-primary hover:underline">
            Ver histórico completo
          </Link>
        </div>
        {items.length === 0 ? (
          <p className="text-xs text-muted-foreground">
            {loading ? "A carregar…" : "Ainda não há alterações aos períodos de lançamento."}
          </p>
        ) : (
          <ul aria-live="polite" className="flex flex-col gap-3.5">
            {items.map(({ log, text }) => (
              <li key={log.id} className="flex items-center gap-3">
                <span
                  className={cn(
                    "flex size-8 shrink-0 items-center justify-center rounded-full text-[11px] font-semibold",
                    TONES[log.entity === "trimester" ? "info" : "primary"],
                  )}
                >
                  {initials(log.user_username)}
                </span>
                <p className="min-w-0 flex-1 text-[13px] text-neutral">
                  <span className="font-semibold text-foreground">{log.user_username || "Sistema"}</span> {text}
                </p>
                <span className="shrink-0 text-xs text-muted-foreground">{formatDateTime(log.created_at)}</span>
              </li>
            ))}
          </ul>
        )}
      </section>

      <section className="flex flex-col gap-3 rounded-lg border bg-table-head px-6 py-5">
        <h2 className="flex items-center gap-2 font-sans text-[15px] font-semibold">
          <Info className="size-4 text-neutral" />
          Como funcionam os períodos
        </h2>
        <ul className="flex flex-col gap-3">
          {RULES.map((rule) => (
            <li key={rule} className="flex items-start gap-2 text-xs text-neutral">
              <Check className="mt-px size-3.5 shrink-0 text-positive" />
              {rule}
            </li>
          ))}
        </ul>
      </section>
    </div>
  );
}
