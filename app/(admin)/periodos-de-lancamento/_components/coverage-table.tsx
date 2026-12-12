"use client";

import { CalendarClock, Search } from "lucide-react";
import { useState } from "react";

import { distinctOptions } from "@/components/shared/assessments/distinct-options";
import { FILTER_ALL, FilterPanel, nextFilters, type FilterField } from "@/components/shared/filter-panel";
import { IconActionButton } from "@/components/shared/icon-action-button";
import { ListHeader } from "@/components/shared/list-header";
import { ListPagination } from "@/components/shared/list-pagination";
import { ListTableHeader } from "@/components/shared/list-table-header";
import { StatusBadge } from "@/components/shared/status-badge";
import { Table, TableBody, TableCell, TableRow } from "@/components/ui/table";
import { paginate } from "@/hooks/catalog/use-catalog-state";
import { cn } from "@/lib/utils";
import { matchesSearch } from "@/lib/utils/matches-search";
import type { LaunchOverviewRow } from "@/services/launch-periods";

import { percent, remainingLabel, shortDate, STATUS, uiStatus, type PeriodStatus } from "../_lib/period-status";

const PAGE_SIZE = 10;

const COLUMNS = [
  { label: "Turma e disciplina" },
  { label: "Professor", className: "w-[170px]" },
  { label: "Prazo em vigor", className: "w-[170px]" },
  { label: "Tempo restante", className: "w-[140px]" },
  { label: "Notas lançadas", className: "w-[150px]" },
  { label: "Estado", className: "w-[116px]" },
  { label: "", className: "w-[56px] text-right" },
];

const FONTE_LABEL = { INDIVIDUAL: "Prazo individual", GERAL: "Período geral", NENHUM: "Sem prazo" } as const;

type Filters = Partial<Record<"classe" | "turma" | "disciplina" | "professor" | "estado" | "fonte" | "progresso", string>>;

/** Prazo que cada professor vê em cada turma-disciplina, com filtros. */
export function CoverageTable({
  rows,
  today,
  busy,
  onSetPeriod,
}: {
  rows: LaunchOverviewRow[];
  today: Date;
  busy: boolean;
  onSetPeriod: (row: LaunchOverviewRow) => void;
}) {
  const [filters, setFilters] = useState<Filters>({});
  const [filtersOpen, setFiltersOpen] = useState(false);
  const [query, setQuery] = useState("");
  const [page, setPage] = useState(1);

  const statusOf = (r: LaunchOverviewRow): PeriodStatus => uiStatus(r.estado, r.data_fim, today);
  const turmaLabel = (r: LaunchOverviewRow) => `${r.classe}.ª ${r.turma_nome}`;

  const inClass = rows.filter((r) => !filters.classe || String(r.classe) === filters.classe);
  const filtered = inClass.filter(
    (r) =>
      (!filters.turma || r.turma_id === filters.turma) &&
      (!filters.disciplina || r.subject_id === filters.disciplina) &&
      (!filters.professor || r.teacher_id === filters.professor) &&
      (!filters.estado || statusOf(r) === filters.estado) &&
      (!filters.fonte || r.fonte === filters.fonte) &&
      (!filters.progresso ||
        (filters.progresso === "completo"
          ? r.notas_esperadas > 0 && r.notas_lancadas >= r.notas_esperadas
          : r.notas_lancadas < r.notas_esperadas)) &&
      matchesSearch(query, turmaLabel(r), r.subject_nome, r.teacher_nome ?? ""),
  );
  const currentPage = Math.min(page, Math.max(1, Math.ceil(filtered.length / PAGE_SIZE)));
  const visible = paginate(filtered, currentPage, PAGE_SIZE);

  const fields: FilterField[] = [
    {
      key: "classe",
      label: "Classe",
      options: [
        { label: "Todas as classes", value: FILTER_ALL },
        ...distinctOptions(rows, (r) => r.classe, (r) => `${r.classe}.ª classe`),
      ],
    },
    {
      key: "turma",
      label: "Turma",
      options: [{ label: "Todas as turmas", value: FILTER_ALL }, ...distinctOptions(inClass, (r) => r.turma_id, turmaLabel)],
    },
    {
      key: "disciplina",
      label: "Disciplina",
      options: [
        { label: "Todas as disciplinas", value: FILTER_ALL },
        ...distinctOptions(rows, (r) => r.subject_id, (r) => r.subject_nome),
      ],
    },
    {
      key: "professor",
      label: "Professor",
      options: [
        { label: "Todos os professores", value: FILTER_ALL },
        ...distinctOptions(rows, (r) => r.teacher_id, (r) => r.teacher_nome),
      ],
    },
    {
      key: "estado",
      label: "Estado",
      options: [
        { label: "Todos os estados", value: FILTER_ALL },
        ...(Object.keys(STATUS) as PeriodStatus[]).map((s) => ({ value: s, label: STATUS[s].label })),
      ],
    },
    {
      key: "fonte",
      label: "Prazo",
      options: [
        { label: "Geral e individual", value: FILTER_ALL },
        { label: "Período geral", value: "GERAL" },
        { label: "Prazo individual", value: "INDIVIDUAL" },
        { label: "Sem prazo", value: "NENHUM" },
      ],
    },
    {
      key: "progresso",
      label: "Notas",
      options: [
        { label: "Todas", value: FILTER_ALL },
        { label: "Com notas em falta", value: "pendente" },
        { label: "Completas", value: "completo" },
      ],
    },
  ];

  function setFilter(key: string, value: string) {
    setFilters((current) => {
      const next = nextFilters(current, key, value);
      if (key === "classe") delete next.turma;
      return next;
    });
    setPage(1);
  }

  return (
    <section className="flex flex-col gap-4">
      <ListHeader
        title="Situação por turma e disciplina"
        count={filtered.length}
        addLabel=""
        onFilter={() => setFiltersOpen((open) => !open)}
        filterOpen={filtersOpen}
        filterCount={Object.values(filters).filter(Boolean).length}
        actions={
          <label className="flex h-10 w-full items-center gap-2 rounded-md border bg-card px-3 sm:w-[240px]">
            <Search className="size-4 shrink-0 text-muted-foreground" />
            <input
              type="search"
              value={query}
              onChange={(event) => {
                setQuery(event.target.value);
                setPage(1);
              }}
              placeholder="Pesquisar turma, disciplina ou professor"
              className="w-full bg-transparent text-xs outline-none placeholder:text-muted-foreground"
            />
          </label>
        }
      />
      {filtersOpen && (
        <FilterPanel
          fields={fields}
          values={filters}
          onChange={setFilter}
          onClear={() => {
            setFilters({});
            setPage(1);
          }}
        />
      )}

      <div className="overflow-hidden rounded-lg border bg-card">
        <div className="px-3 pt-1 sm:px-6 sm:pt-4">
          <Table stack>
            <ListTableHeader columns={COLUMNS} />
            <TableBody>
              {visible.map((row) => {
                const status = statusOf(row);
                const progress = percent(row.notas_lancadas, row.notas_esperadas);
                return (
                  <TableRow key={row.turma_disciplina_id} className="h-14 text-[13px] last:border-0">
                    <TableCell className="pl-4">
                      <span className="flex flex-col gap-0.5">
                        <span className="font-medium">{row.subject_nome}</span>
                        <span className="text-[11px] text-muted-foreground">{turmaLabel(row)}</span>
                      </span>
                    </TableCell>
                    <TableCell className="text-xs">{row.teacher_nome ?? "—"}</TableCell>
                    <TableCell>
                      <span className="flex flex-col gap-0.5">
                        <span>
                          {row.data_inicio || row.data_fim
                            ? `${shortDate(row.data_inicio)} – ${shortDate(row.data_fim)}`
                            : "—"}
                        </span>
                        <span
                          className={cn(
                            "text-[11px]",
                            row.fonte === "INDIVIDUAL" ? "text-pending" : "text-muted-foreground",
                          )}
                        >
                          {FONTE_LABEL[row.fonte]}
                        </span>
                      </span>
                    </TableCell>
                    <TableCell className="text-xs font-medium">
                      {remainingLabel(status, row.data_inicio, row.data_fim, today)}
                    </TableCell>
                    <TableCell>
                      <span className="flex items-center gap-2">
                        <span className="h-1.5 w-[70px] overflow-hidden rounded-[3px] bg-[#f0f0f4]">
                          <span
                            className={cn("block h-full rounded-[3px]", progress >= 100 ? "bg-positive" : "bg-primary")}
                            style={{ width: `${progress}%` }}
                          />
                        </span>
                        <span className="text-xs text-muted-foreground">
                          {row.notas_lancadas}/{row.notas_esperadas}
                        </span>
                      </span>
                    </TableCell>
                    <TableCell>
                      <StatusBadge tone={STATUS[status].tone}>{STATUS[status].label}</StatusBadge>
                    </TableCell>
                    <TableCell className="pr-4">
                      <div className="flex justify-end">
                        <IconActionButton
                          icon={CalendarClock}
                          label={`Definir prazo individual para ${row.subject_nome} · ${turmaLabel(row)}`}
                          disabled={busy}
                          onClick={() => onSetPeriod(row)}
                        />
                      </div>
                    </TableCell>
                  </TableRow>
                );
              })}
              {visible.length === 0 && (
                <TableRow className="hover:bg-transparent">
                  <TableCell colSpan={COLUMNS.length} className="h-24 text-center text-muted-foreground">
                    {rows.length === 0
                      ? "Não há disciplinas atribuídas às turmas deste ano letivo."
                      : "Nenhuma turma-disciplina corresponde aos filtros."}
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
          noun="turmas-disciplinas"
          onPageChange={setPage}
        />
      </div>
    </section>
  );
}
