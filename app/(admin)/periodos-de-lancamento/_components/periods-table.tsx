"use client";

import { CalendarPlus, Lock, LockOpen, Pencil, Search, Trash2 } from "lucide-react";
import { useState } from "react";

import { IconActionButton } from "@/components/shared/icon-action-button";
import { ListPagination } from "@/components/shared/list-pagination";
import { ListTableHeader } from "@/components/shared/list-table-header";
import { ListTabs } from "@/components/shared/list-tabs";
import { StatusBadge } from "@/components/shared/status-badge";
import { Table, TableBody, TableCell, TableRow } from "@/components/ui/table";
import { paginate } from "@/hooks/catalog/use-catalog-state";
import { cn } from "@/lib/utils";
import { daysBetween, plural } from "@/lib/utils/format-date";
import { matchesSearch } from "@/lib/utils/matches-search";
import type { LaunchOverviewRow, LaunchPeriod } from "@/services/launch-periods";

import {
  parseDay,
  percent,
  periodState,
  remainingLabel,
  scopeLabel,
  shortDate,
  STATUS,
  uiStatus,
  type PeriodStatus,
} from "../_lib/period-status";

type View = "all" | PeriodStatus;

const PAGE_SIZE = 8;

const REMAINING_COLOR: Record<PeriodStatus, string> = {
  open: "text-foreground",
  ending: "text-pending",
  closed: "text-muted-foreground",
  scheduled: "text-info",
  blocked: "text-negative",
  free: "text-foreground",
};

const COLUMNS = [
  { label: "Âmbito" },
  { label: "Período", className: "w-[150px]" },
  { label: "Tempo restante", className: "w-[140px]" },
  { label: "Em vigor em", className: "w-[180px]" },
  { label: "Estado", className: "w-[116px]" },
  { label: "Ações", className: "w-[170px] text-right" },
];

export type PeriodAction = "edit" | "extend" | "close" | "reopen" | "openNow" | "delete";

type PeriodsTableProps = {
  periods: LaunchPeriod[];
  rows: LaunchOverviewRow[];
  blocked: boolean;
  today: Date;
  busy: boolean;
  extensionDays: number;
  onAction: (period: LaunchPeriod, action: PeriodAction) => void;
};

/** Prazos individuais do trimestre, com as ações rápidas de prolongar, encerrar e reabrir. */
export function PeriodsTable({ periods, rows, blocked, today, busy, extensionDays, onAction }: PeriodsTableProps) {
  const [query, setQuery] = useState("");
  const [view, setView] = useState<View>("all");
  const [page, setPage] = useState(1);

  const statuses = new Map(
    periods.map((p) => [p.id, uiStatus(periodState(p, blocked, today), p.data_fim, today)]),
  );
  const countOf = (status: PeriodStatus) => periods.filter((p) => statuses.get(p.id) === status).length;

  const searched = periods.filter((p) => matchesSearch(query, scopeLabel(p), p.notes));
  const filtered = view === "all" ? searched : searched.filter((p) => statuses.get(p.id) === view);
  const currentPage = Math.min(page, Math.max(1, Math.ceil(filtered.length / PAGE_SIZE)));
  const visible = paginate(filtered, currentPage, PAGE_SIZE);

  return (
    <section className="overflow-hidden rounded-lg border bg-card">
      <ListTabs
        value={view}
        onChange={(next) => {
          setView(next);
          setPage(1);
        }}
        tabs={[
          { key: "all", label: "Todos", count: periods.length, tone: "primary" },
          { key: "open", label: "Abertos", count: countOf("open"), tone: "positive" },
          { key: "ending", label: "A terminar", count: countOf("ending"), tone: "pending" },
          { key: "closed", label: "Encerrados", count: countOf("closed"), tone: "neutral" },
          { key: "scheduled", label: "Agendados", count: countOf("scheduled"), tone: "info" },
        ]}
      >
        <label className="mb-3 flex h-10 w-full shrink-0 items-center gap-2 rounded-md border bg-card px-3 sm:mb-0 sm:ml-auto sm:h-9 sm:w-[220px]">
          <Search className="size-4 shrink-0 text-muted-foreground" />
          <input
            type="search"
            value={query}
            onChange={(event) => {
              setQuery(event.target.value);
              setPage(1);
            }}
            placeholder="Pesquisar disciplina, turma ou professor"
            className="w-full bg-transparent text-xs outline-none placeholder:text-muted-foreground"
          />
        </label>
      </ListTabs>

      <div className="px-3 pt-1 sm:px-6 sm:pt-4">
        <Table stack>
          <ListTableHeader columns={COLUMNS} />
          <TableBody>
            {visible.map((period) => {
              const status = statuses.get(period.id)!;
              const length = daysBetween(parseDay(period.data_inicio), parseDay(period.data_fim)) + 1;
              const covered = rows.filter((r) => r.period_id === period.id);
              const done = covered.reduce((n, r) => n + r.notas_lancadas, 0);
              const expected = covered.reduce((n, r) => n + r.notas_esperadas, 0);
              const progress = percent(done, expected);
              const label = scopeLabel(period);

              return (
                <TableRow key={period.id} className="h-14 text-[13px] last:border-0">
                  <TableCell className="pl-4">
                    <span className="flex flex-col gap-0.5">
                      <span className="font-medium">{label}</span>
                      {period.notes && (
                        <span className="line-clamp-1 text-[11px] text-muted-foreground">{period.notes}</span>
                      )}
                    </span>
                  </TableCell>
                  <TableCell>
                    <span className="flex flex-col gap-0.5">
                      <span>
                        {shortDate(period.data_inicio)} – {shortDate(period.data_fim)}
                      </span>
                      <span className="text-[11px] text-muted-foreground">{plural(length, "dia", "dias")}</span>
                    </span>
                  </TableCell>
                  <TableCell className={cn("text-xs font-medium", REMAINING_COLOR[status])}>
                    {remainingLabel(status, period.data_inicio, period.data_fim, today)}
                  </TableCell>
                  <TableCell>
                    {covered.length === 0 ? (
                      <span
                        className="text-xs text-muted-foreground"
                        title="Nenhuma turma-disciplina usa este prazo: não há nenhuma no âmbito, ou há um prazo mais específico."
                      >
                        Nenhuma turma-disciplina
                      </span>
                    ) : (
                      <span className="flex flex-col gap-1">
                        <span className="text-[11px] text-muted-foreground">
                          {plural(covered.length, "turma-disciplina", "turmas-disciplinas")}
                        </span>
                        <span className="flex items-center gap-2">
                          <span
                            role="meter"
                            aria-label={`Notas lançadas em ${label}`}
                            aria-valuemin={0}
                            aria-valuemax={100}
                            aria-valuenow={progress}
                            className="h-1.5 w-[90px] overflow-hidden rounded-[3px] bg-[#f0f0f4]"
                          >
                            <span
                              className={cn(
                                "block h-full rounded-[3px]",
                                status === "ending" ? "bg-pending" : progress >= 50 ? "bg-positive" : "bg-primary",
                              )}
                              style={{ width: `${progress}%` }}
                            />
                          </span>
                          <span className="text-xs font-medium">{progress}%</span>
                        </span>
                      </span>
                    )}
                  </TableCell>
                  <TableCell>
                    <StatusBadge tone={STATUS[status].tone}>{STATUS[status].label}</StatusBadge>
                  </TableCell>
                  <TableCell className="pr-4">
                    <div className="flex justify-end gap-2">
                      <IconActionButton
                        icon={Pencil}
                        label={`Editar prazo de ${label}`}
                        disabled={busy}
                        onClick={() => onAction(period, "edit")}
                      />
                      <IconActionButton
                        icon={CalendarPlus}
                        label={`Prolongar prazo de ${label} em ${extensionDays} dias`}
                        variant={status === "ending" ? "warning" : "default"}
                        disabled={busy || status === "scheduled"}
                        onClick={() => onAction(period, "extend")}
                      />
                      {status === "closed" || status === "scheduled" ? (
                        <IconActionButton
                          icon={LockOpen}
                          label={status === "closed" ? `Reabrir ${label}` : `Abrir ${label} já hoje`}
                          disabled={busy}
                          onClick={() => onAction(period, status === "closed" ? "reopen" : "openNow")}
                        />
                      ) : (
                        <IconActionButton
                          icon={Lock}
                          label={`Encerrar ${label} já`}
                          disabled={busy || status === "blocked"}
                          onClick={() => onAction(period, "close")}
                        />
                      )}
                      <IconActionButton
                        icon={Trash2}
                        label={`Eliminar prazo de ${label}`}
                        variant="danger"
                        disabled={busy}
                        onClick={() => onAction(period, "delete")}
                      />
                    </div>
                  </TableCell>
                </TableRow>
              );
            })}
            {visible.length === 0 && (
              <TableRow className="hover:bg-transparent">
                <TableCell colSpan={COLUMNS.length} className="h-24 text-center text-muted-foreground">
                  {periods.length === 0
                    ? "Sem prazos individuais: todas as turmas-disciplinas seguem o período geral."
                    : "Nenhum prazo corresponde à pesquisa."}
                </TableCell>
              </TableRow>
            )}
          </TableBody>
        </Table>
      </div>

      <ListPagination
        page={currentPage}
        pageSize={PAGE_SIZE}
        total={filtered.length}
        noun="prazos"
        onPageChange={setPage}
      />
    </section>
  );
}
