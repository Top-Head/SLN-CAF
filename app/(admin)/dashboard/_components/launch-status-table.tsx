"use client";

import { ChevronDown, ChevronRight, Search, School, UserRound, X } from "lucide-react";
import Link from "next/link";
import { Fragment, useEffect, useMemo, useState } from "react";

import { FilterSelect } from "@/components/shared/filter-select";
import { ListPagination } from "@/components/shared/list-pagination";
import { ListTabs, type ListTab } from "@/components/shared/list-tabs";
import { TONES, type Tone } from "@/components/shared/tone";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { useLaunchStatus } from "@/hooks/admin-dashboard/use-admin-dashboard";
import { cn } from "@/lib/utils";
import { formatDateTime } from "@/lib/utils/format-date";
import { getInitials } from "@/lib/utils/get-initials";
import type {
  LaunchStatus,
  LaunchStatusCounts,
  LaunchStatusRow,
} from "@/services/admin-dashboard";

const ALL = "all";
const PAGE_SIZE = 10;
const SEARCH_DEBOUNCE_MS = 350;

type TabKey = typeof ALL | LaunchStatus;

const TABS: { key: TabKey; label: string; tone: Tone; count: keyof LaunchStatusCounts }[] = [
  { key: ALL, label: "Todos", tone: "primary", count: "all" },
  { key: "PENDENTE", label: "Pendentes", tone: "pending", count: "pendente" },
  { key: "EM_CURSO", label: "Em curso", tone: "info", count: "em_curso" },
  { key: "CONCLUIDO", label: "Concluídos", tone: "positive", count: "concluido" },
];

const STATUS: Record<LaunchStatus, { label: string; tone: Tone }> = {
  PENDENTE: { label: "Pendente", tone: "pending" },
  EM_CURSO: { label: "Em curso", tone: "info" },
  CONCLUIDO: { label: "Concluído", tone: "positive" },
  SEM_ALUNOS: { label: "Sem alunos", tone: "neutral" },
};

const BAR_COLOR: Record<LaunchStatus, string> = {
  PENDENTE: "bg-pending",
  EM_CURSO: "bg-info",
  CONCLUIDO: "bg-positive",
  SEM_ALUNOS: "bg-neutral",
};

type Option = { label: string; value: string };

type LaunchStatusTableProps = {
  schoolYear?: string;
  trimester?: string;
  turmaOptions: Option[];
  teacherOptions: Option[];
};

export function LaunchStatusTable({
  schoolYear,
  trimester,
  turmaOptions,
  teacherOptions,
}: LaunchStatusTableProps) {
  const [tab, setTab] = useState<TabKey>(ALL);
  const [turma, setTurma] = useState(ALL);
  const [teacher, setTeacher] = useState(ALL);
  const [searchInput, setSearchInput] = useState("");
  const [search, setSearch] = useState("");
  const [page, setPage] = useState(1);
  const [expanded, setExpanded] = useState<string | null>(null);

  useEffect(() => {
    const timer = setTimeout(() => {
      setSearch(searchInput.trim());
      setPage(1);
    }, SEARCH_DEBOUNCE_MS);
    return () => clearTimeout(timer);
  }, [searchInput]);

  const params = useMemo(
    () => ({
      ...(schoolYear ? { school_year: schoolYear } : {}),
      ...(trimester ? { trimester } : {}),
      ...(turma !== ALL ? { turma } : {}),
      ...(teacher !== ALL ? { teacher } : {}),
      ...(tab !== ALL ? { status: tab } : {}),
      ...(search ? { search } : {}),
      page,
      page_size: PAGE_SIZE,
    }),
    [schoolYear, trimester, turma, teacher, tab, search, page],
  );

  const { page: data, status, error, refetch } = useLaunchStatus(params);
  const loading = status === "loading" || status === "idle";
  const rows = data?.results ?? [];
  const counts = data?.status_counts;
  const hasFilters = turma !== ALL || teacher !== ALL || search !== "";

  const tabs: ListTab<TabKey>[] = TABS.map(({ key, label, tone, count }) => ({
    key,
    label,
    tone,
    count: counts?.[count] ?? 0,
  }));

  const resetPage = <T,>(setter: (value: T) => void) => (value: T) => {
    setter(value);
    setPage(1);
    setExpanded(null);
  };

  const clearFilters = () => {
    setTurma(ALL);
    setTeacher(ALL);
    setSearchInput("");
    setSearch("");
    setPage(1);
  };

  const trimesterLabel = data?.filters.trimester
    ? `${data.filters.trimester.numero}.º trimestre`
    : null;

  return (
    <section data-tour="lancamentos" className="overflow-hidden rounded-lg border bg-card">
      <ListTabs tabs={tabs} value={tab} onChange={resetPage(setTab)}>
        <Link
          href="/lancamento-de-notas"
          className="ml-auto flex items-center gap-1.5 text-[13px] font-medium text-primary hover:underline"
        >
          Ver todas
          <ChevronRight className="size-4" />
        </Link>
      </ListTabs>

      <div className="flex flex-wrap items-center gap-2 border-b px-4 py-3 sm:px-6">
        <div className="flex min-w-0 flex-col">
          <h2 className="font-sans text-sm font-semibold">Lançamento de notas por professor</h2>
          {trimesterLabel && (
            <p className="text-xs text-muted-foreground">
              {trimesterLabel} · {data?.filters.school_year.label}
            </p>
          )}
        </div>
        <div className="ml-auto flex flex-wrap items-center gap-2">
          <label className="flex h-10 w-full items-center gap-2 rounded-md border bg-card px-3 text-[13px] focus-within:border-primary/50 sm:w-[240px]">
            <Search className="size-4 shrink-0 text-muted-foreground" aria-hidden />
            <span className="sr-only">Pesquisar</span>
            <input
              type="search"
              value={searchInput}
              onChange={(event) => setSearchInput(event.target.value)}
              placeholder="Professor, turma ou disciplina"
              className="min-w-0 flex-1 bg-transparent outline-none placeholder:text-muted-foreground"
            />
          </label>
          <FilterSelect
            label="Turma"
            icon={School}
            value={turma}
            options={[{ label: "Todas as turmas", value: ALL }, ...turmaOptions]}
            onChange={resetPage(setTurma)}
          />
          <FilterSelect
            label="Professor"
            icon={UserRound}
            value={teacher}
            options={[{ label: "Todos os professores", value: ALL }, ...teacherOptions]}
            onChange={resetPage(setTeacher)}
          />
          {hasFilters && (
            <button
              type="button"
              onClick={clearFilters}
              className="flex h-10 items-center gap-1.5 rounded-md px-3 text-[13px] text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
            >
              <X className="size-4" aria-hidden />
              Limpar
            </button>
          )}
        </div>
      </div>

      {status === "error" && (
        <div className="m-4 rounded-md border border-destructive/30 bg-destructive/5 p-4 text-[13px] sm:mx-6">
          <p className="text-destructive">{error}</p>
          <button type="button" onClick={() => void refetch()} className="mt-2 text-primary underline">
            Tentar novamente
          </button>
        </div>
      )}

      <div
        className={cn("px-3 pt-1 sm:px-6 sm:pt-4", loading && data && "opacity-60 transition-opacity")}
        aria-busy={loading}
      >
        <Table stack>
          <TableHeader className="[&_tr]:border-0">
            <TableRow className="hover:bg-transparent">
              {[
                ["Professor", ""],
                ["Turma", "w-[170px]"],
                ["Disciplinas lançadas", "w-[210px]"],
                ["Último lançamento", "w-[150px]"],
                ["Estado", "w-[120px]"],
                ["", "w-10"],
              ].map(([label, width], i, all) => (
                <TableHead
                  key={label || i}
                  className={cn(
                    "h-11 bg-table-head text-[11px] font-medium text-muted-foreground uppercase",
                    i === 0 && "rounded-l-md pl-4",
                    i === all.length - 1 && "rounded-r-md pr-4",
                    width,
                  )}
                >
                  {label}
                </TableHead>
              ))}
            </TableRow>
          </TableHeader>
          <TableBody>
            {rows.map((row) => (
              <Fragment key={row.id}>
                <LaunchRow
                  row={row}
                  open={expanded === row.id}
                  onToggle={() => setExpanded((current) => (current === row.id ? null : row.id))}
                />
                {expanded === row.id && <SubjectsDetail row={row} />}
              </Fragment>
            ))}
            {rows.length === 0 && status !== "error" && (
              <TableRow className="hover:bg-transparent">
                <TableCell colSpan={6} className="h-24 text-center text-[13px] text-muted-foreground">
                  {loading
                    ? "A carregar lançamentos…"
                    : !trimester && !data?.filters.trimester
                      ? "Ainda não há trimestres neste ano lectivo."
                      : hasFilters || tab !== ALL
                        ? "Nenhum lançamento corresponde aos filtros."
                        : "Ainda não há disciplinas atribuídas a professores neste ano lectivo."}
                </TableCell>
              </TableRow>
            )}
          </TableBody>
        </Table>
      </div>

      <div className="mt-3">
        <ListPagination
          page={page}
          pageSize={PAGE_SIZE}
          total={data?.count ?? 0}
          noun="lançamentos"
          onPageChange={(value) => {
            setPage(value);
            setExpanded(null);
          }}
        />
      </div>
    </section>
  );
}

function LaunchRow({
  row,
  open,
  onToggle,
}: {
  row: LaunchStatusRow;
  open: boolean;
  onToggle: () => void;
}) {
  const status = STATUS[row.status];
  const progress = Number(row.progress) || 0;

  return (
    <TableRow className="h-14 cursor-pointer text-[13px]" onClick={onToggle}>
      <TableCell className="pl-4">
        <div className="flex items-center gap-2.5">
          <span className="flex size-[30px] shrink-0 items-center justify-center rounded-full bg-neutral-soft text-[11px] font-semibold text-neutral">
            {getInitials(row.teacher_nome)}
          </span>
          <span className="font-medium">{row.teacher_nome}</span>
        </div>
      </TableCell>
      <TableCell>
        <div className="flex flex-col">
          <span>{row.turma_label}</span>
          <span className="text-xs text-muted-foreground">
            {row.course_nome} · {row.students} alunos
          </span>
        </div>
      </TableCell>
      <TableCell>
        <div className="flex flex-col gap-1.5">
          <span className="flex items-baseline gap-2">
            <span className="font-medium">
              {row.subjects_launched} / {row.subjects_total}
            </span>
            <span className="text-xs text-muted-foreground">
              {progress.toLocaleString("pt-PT")}% das notas
            </span>
          </span>
          <span
            className="h-1.5 w-full max-w-[160px] overflow-hidden rounded-full bg-muted"
            role="progressbar"
            aria-valuenow={progress}
            aria-valuemin={0}
            aria-valuemax={100}
            aria-label="Progresso do lançamento"
          >
            <span
              className={cn("block h-full rounded-full", BAR_COLOR[row.status])}
              style={{ width: `${Math.min(100, progress)}%` }}
            />
          </span>
        </div>
      </TableCell>
      <TableCell className={cn(!row.last_launch_at && "text-muted-foreground")}>
        {row.last_launch_at ? formatDateTime(row.last_launch_at) : "—"}
      </TableCell>
      <TableCell>
        <span
          className={cn(
            "inline-flex items-center gap-1.5 rounded-sm px-2 py-[3px] text-xs font-medium whitespace-nowrap",
            TONES[status.tone],
          )}
        >
          <span className="size-1.5 rounded-full bg-current" />
          {status.label}
        </span>
      </TableCell>
      <TableCell className="pr-4">
        <button
          type="button"
          aria-expanded={open}
          aria-label={open ? "Esconder disciplinas" : "Ver disciplinas"}
          onClick={(event) => {
            event.stopPropagation();
            onToggle();
          }}
          className="mx-auto flex text-primary"
        >
          {open ? <ChevronDown className="size-4" /> : <ChevronRight className="size-4" />}
        </button>
      </TableCell>
    </TableRow>
  );
}

function SubjectsDetail({ row }: { row: LaunchStatusRow }) {
  return (
    <TableRow className="bg-muted/40 hover:bg-muted/40">
      <TableCell colSpan={6} className="px-4 py-3">
        <ul className="grid grid-cols-1 gap-2 sm:grid-cols-2 xl:grid-cols-3">
          {row.subjects.map((subject) => {
            const percent = subject.grades_expected
              ? Math.round((subject.grades_launched / subject.grades_expected) * 100)
              : 0;
            return (
              <li
                key={subject.turma_disciplina}
                className="flex items-center justify-between gap-3 rounded-md border bg-card px-3 py-2 text-[13px]"
              >
                <span className="truncate font-medium">{subject.subject_nome}</span>
                <span
                  className={cn(
                    "shrink-0 text-xs",
                    subject.completed ? "text-positive" : "text-muted-foreground",
                  )}
                >
                  {subject.grades_launched}/{subject.grades_expected} notas · {percent}%
                </span>
              </li>
            );
          })}
        </ul>
      </TableCell>
    </TableRow>
  );
}
