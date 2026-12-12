"use client";

import { Calendar, Lock, LockOpen } from "lucide-react";
import { Fragment } from "react";

import { StatusBadge } from "@/components/shared/status-badge";
import { cn } from "@/lib/utils";
import { daysBetween } from "@/lib/utils/format-date";
import type { LaunchOverview } from "@/services/launch-periods";

import { parseDay, percent, remainingLabel, shortDate, STATUS, uiStatus } from "../_lib/period-status";

type SystemStatusCardProps = {
  overview: LaunchOverview;
  today: Date;
  busy: boolean;
  onEditDates: () => void;
  onToggleBlock: () => void;
};

/** Período geral do trimestre e bloqueio de todos os lançamentos. */
export function SystemStatusCard({ overview, today, busy, onEditDates, onToggleBlock }: SystemStatusCardProps) {
  const { trimester, resumo } = overview;
  const blocked = trimester.lancamento_bloqueado || trimester.status === "FECHADO";
  const status = uiStatus(trimester.estado, trimester.data_fim, today);
  const open = !blocked && (status === "open" || status === "ending" || status === "free");

  const start = trimester.data_inicio ? parseDay(trimester.data_inicio) : null;
  const end = trimester.data_fim ? parseDay(trimester.data_fim) : null;
  const total = start && end ? Math.max(1, daysBetween(start, end) + 1) : 0;
  const elapsed = start && end ? Math.min(total, Math.max(0, daysBetween(start, today) + 1)) : 0;

  const indicators = [
    { label: "Turmas-disciplinas abertas", value: String(resumo.abertas), total: `de ${resumo.turma_disciplinas}` },
    {
      label: "Notas lançadas",
      value: `${percent(resumo.notas_lancadas, resumo.notas_esperadas)}%`,
      total: `${resumo.notas_lancadas.toLocaleString("pt-PT")} de ${resumo.notas_esperadas.toLocaleString("pt-PT")}`,
    },
    {
      label: "Professores com pendências",
      value: String(resumo.professores_com_pendentes),
      total: `de ${resumo.professores}`,
    },
  ];

  return (
    <section className="flex flex-col gap-5 rounded-[10px] border bg-card px-6 py-[22px]">
      <div className="flex flex-wrap items-center gap-4">
        <span
          className={cn(
            "flex size-12 shrink-0 items-center justify-center rounded-full",
            open ? "bg-positive-soft text-positive" : "bg-neutral-soft text-neutral",
          )}
        >
          {open ? <LockOpen className="size-[22px]" /> : <Lock className="size-[22px]" />}
        </span>
        <div className="flex min-w-0 flex-1 flex-col gap-1">
          <span className="text-[11px] font-medium text-muted-foreground">PERÍODO GERAL DE LANÇAMENTO</span>
          <div className="flex flex-wrap items-center gap-2.5">
            <h2 className="font-sans text-lg font-semibold">
              {trimester.status === "FECHADO"
                ? "Trimestre fechado"
                : blocked
                  ? "Lançamentos bloqueados"
                  : `Lançamento de notas ${open ? "aberto" : status === "scheduled" ? "agendado" : "encerrado"}`}
            </h2>
            <StatusBadge tone={STATUS[status].tone}>{STATUS[status].label}</StatusBadge>
          </div>
          <p className="text-xs text-muted-foreground">
            {trimester.numero}.º trimestre · Ano lectivo {trimester.ano_letivo} ·{" "}
            {start || end
              ? `${shortDate(trimester.data_inicio)} – ${shortDate(trimester.data_fim)}`
              : "sem datas definidas: os professores lançam enquanto o trimestre estiver aberto"}
            {resumo.prazos_individuais > 0 &&
              ` · ${resumo.prazos_individuais} ${resumo.prazos_individuais === 1 ? "prazo individual" : "prazos individuais"}`}
          </p>
        </div>
        <button
          type="button"
          onClick={onEditDates}
          disabled={busy || trimester.status === "FECHADO"}
          className="flex h-10 items-center gap-2 rounded-md border bg-card pr-4 pl-3.5 text-[13px] transition-colors hover:bg-muted disabled:opacity-50"
        >
          <Calendar className="size-4 text-neutral" />
          {start || end ? "Editar datas" : "Definir datas"}
        </button>
        <button
          type="button"
          onClick={onToggleBlock}
          disabled={busy || trimester.status === "FECHADO"}
          className="flex h-10 items-center gap-2 rounded-md bg-foreground pr-4 pl-3.5 text-[13px] font-medium text-background transition-colors hover:bg-foreground/90 disabled:opacity-50"
        >
          {trimester.lancamento_bloqueado ? <LockOpen className="size-4" /> : <Lock className="size-4" />}
          {trimester.lancamento_bloqueado ? "Desbloquear lançamentos" : "Bloquear lançamentos"}
        </button>
      </div>

      <div className="flex flex-wrap items-center gap-y-4 border-t pt-[18px]">
        <div className="flex min-w-[260px] flex-1 flex-col gap-2 pr-8">
          <div className="flex justify-between gap-4 text-xs whitespace-nowrap">
            <span className="text-neutral">Abertura · {shortDate(trimester.data_inicio)}</span>
            <span className="font-semibold">
              {remainingLabel(status, trimester.data_inicio, trimester.data_fim, today)}
            </span>
            <span className="text-neutral">Fecho geral · {shortDate(trimester.data_fim)}</span>
          </div>
          <div
            role="progressbar"
            aria-label="Prazo geral decorrido"
            aria-valuemin={0}
            aria-valuemax={total}
            aria-valuenow={elapsed}
            className="h-2 overflow-hidden rounded-sm bg-[#f0f0f4]"
          >
            <div
              className={cn("h-full rounded-sm", status === "ending" ? "bg-pending" : "bg-positive")}
              style={{ width: total ? `${(elapsed / total) * 100}%` : "0%" }}
            />
          </div>
        </div>
        {indicators.map(({ label, value, total: of }) => (
          <Fragment key={label}>
            <div aria-hidden className="h-10 w-px bg-border" />
            <div className="flex flex-col gap-1 pr-2 pl-6 whitespace-nowrap">
              <span className="text-xs text-muted-foreground">{label}</span>
              <span className="flex items-baseline gap-1.5">
                <span className="text-xl font-black">{value}</span>
                <span className="text-xs text-muted-foreground">{of}</span>
              </span>
            </div>
          </Fragment>
        ))}
      </div>
    </section>
  );
}
