"use client";

import { CircleAlert, FileSpreadsheet, Printer, RefreshCw, Search } from "lucide-react";
import { useEffect, useState } from "react";

import { ReportInfo } from "@/components/shared/class-report/report-info";
import {
  FILTER_ALL,
  FilterPanel,
  nextFilters,
  type FilterField,
} from "@/components/shared/filter-panel";
import { ListHeader } from "@/components/shared/list-header";
import { ListTabs } from "@/components/shared/list-tabs";
import { currentAccessToken } from "@/components/shared/resource/resource-manager";
import { StatusBadge } from "@/components/shared/status-badge";
import type { Tone } from "@/components/shared/tone";
import { Table, TableBody, TableCell, TableFooter, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { useAllCourses } from "@/hooks/academic/use-courses";
import { useAllSchoolClasses } from "@/hooks/academic/use-school-classes";
import { useAllSchoolYears } from "@/hooks/academic/use-school-years";
import { useAllTurmas } from "@/hooks/academic/use-turmas";
import { errorMessage } from "@/lib/notify";
import { cn } from "@/lib/utils";
import { formatGrade } from "@/lib/utils/format-grade";
import { matchesSearch } from "@/lib/utils/matches-search";
import { compareTurmas, turmaLabel } from "@/lib/utils/turma-label";
import { getPauta, type Pauta, type PautaResult, type PautaStudent } from "@/services/pautas";

import { PautaPrintSheet } from "./pauta-print-sheet";

type View = "all" | PautaResult;
type Selection = Partial<Record<"school_year" | "school_class" | "course" | "turma" | "trimestre", string>>;
type RowFilters = Partial<Record<"genero" | "negativa", string>>;

const RESULTS: Record<PautaResult, { label: string; tone: Tone }> = {
  APROVADO: { label: "Aprovado", tone: "positive" },
  RECURSO: { label: "Recurso", tone: "pending" },
  REPROVADO: { label: "Reprovado", tone: "negative" },
  PENDENTE: { label: "Pendente", tone: "neutral" },
  DESISTENTE: { label: "Desistente", tone: "info" },
};

const num = (value: string | null | undefined) => (value === null || value === undefined ? null : Number(value));

function abbreviation(name: string) {
  const words = name.split(/\s+/).filter((w) => w.length > 2);
  const text = words.length > 1 ? words.map((w) => w[0]).join("") : name.slice(0, 3);
  return text.toLocaleUpperCase("pt");
}

function downloadCsv(pauta: Pauta, students: PautaStudent[]) {
  const cell = (value: string | number | null | undefined) => {
    const text = value === null || value === undefined ? "" : String(value).replace(".", ",");
    return /[;"\n]/.test(text) ? `"${text.replace(/"/g, '""')}"` : text;
  };
  const header = ["N.º", "Processo", "Estudante", ...pauta.subjects.map((s) => s.nome), "Média", "Negativas", "Resultado"];
  const rows = students.map((s) => [
    s.numero,
    s.numero_processo,
    s.nome,
    ...pauta.subjects.map((sub) => s.grades[sub.turma_disciplina_id]?.mt),
    s.media,
    s.negativas,
    RESULTS[s.resultado].label,
  ]);
  const csv = [header, ...rows].map((r) => r.map(cell).join(";")).join("\r\n");
  const url = URL.createObjectURL(new Blob(["﻿" + csv], { type: "text/csv;charset=utf-8" }));
  const link = document.createElement("a");
  link.href = url;
  link.download = `pauta-${pauta.turma.classe}${pauta.turma.nome}-${pauta.trimester.numero}T-${pauta.turma.ano_letivo.replace("/", "-")}.csv`;
  link.click();
  URL.revokeObjectURL(url);
}

type Loaded = { key: string; pauta: Pauta | null; error: string | null };

type ClassReportProps = {
  turmas?: { id: string; label: string }[];
};

export function ClassReport({ turmas: allowed }: ClassReportProps = {}) {
  const scoped = allowed !== undefined;
  const turmas = useAllTurmas({ enabled: !scoped });
  const classes = useAllSchoolClasses({ enabled: !scoped });
  const years = useAllSchoolYears({ enabled: !scoped });
  const courses = useAllCourses({ enabled: !scoped });

  const [selection, setSelection] = useState<Selection>({});
  const [rowFilters, setRowFilters] = useState<RowFilters>({});
  const [filtersOpen, setFiltersOpen] = useState(true);
  const [view, setView] = useState<View>("all");
  const [query, setQuery] = useState("");
  const [detailed, setDetailed] = useState(false);
  const [reload, setReload] = useState(0);
  const [loaded, setLoaded] = useState<Loaded | null>(null);

  const classNumber = (classId: string) => classes.items.find((c) => c.id === classId)?.numero;
  const sorted = [...turmas.items].sort(compareTurmas);
  const inYear = sorted.filter((t) => !selection.school_year || t.school_year === selection.school_year);
  const inClass = inYear.filter((t) => !selection.school_class || t.school_class === selection.school_class);
  const candidates = inClass.filter((t) => !selection.course || t.course === selection.course);
  const turmaId = scoped
    ? (allowed.find((t) => t.id === selection.turma) ?? allowed[0])?.id
    : candidates.some((t) => t.id === selection.turma)
      ? selection.turma!
      : candidates[0]?.id;

  const requestKey = turmaId ? `${turmaId}:${selection.trimestre ?? ""}:${reload}` : null;
  useEffect(() => {
    if (!turmaId || !requestKey) return;
    let active = true;
    getPauta(
      { turma: turmaId, trimestre: selection.trimestre ? Number(selection.trimestre) : undefined },
      currentAccessToken(),
    ).then(
      (pauta) => active && setLoaded({ key: requestKey, pauta, error: null }),
      (cause) =>
        active &&
        setLoaded({ key: requestKey, pauta: null, error: errorMessage(cause, "Não foi possível carregar a pauta.") }),
    );
    return () => {
      active = false;
    };
  }, [turmaId, selection.trimestre, requestKey]);

  const loading = requestKey !== null && loaded?.key !== requestKey;
  const pauta = !loading ? loaded?.pauta ?? null : null;
  const error = !loading ? loaded?.error ?? null : null;
  const passing = pauta ? Number(pauta.scale.passing) : 10;
  const gradeColor = (value: number | null) =>
    value === null ? "text-muted-foreground" : value < passing ? "text-negative" : "text-foreground";

  const trimesterField: FilterField = {
    key: "trimestre",
    label: "Trimestre",
    options: [
      { label: "Trimestre em curso", value: FILTER_ALL },
      { label: "1.º trimestre", value: "1" },
      { label: "2.º trimestre", value: "2" },
      { label: "3.º trimestre", value: "3" },
    ],
  };

  const selectionFields: FilterField[] = scoped
    ? [
        ...(allowed.length > 1
          ? [{ key: "turma", label: "Turma", options: allowed.map((t) => ({ value: t.id, label: t.label })) }]
          : []),
        trimesterField,
      ]
    : [
    {
      key: "school_year",
      label: "Ano letivo",
      options: [
        { label: "Todos os anos", value: FILTER_ALL },
        ...[...years.items]
          .sort((a, b) => b.ano_inicio - a.ano_inicio)
          .map((y) => ({ value: y.id, label: `${y.ano_inicio}/${y.ano_fim}` })),
      ],
    },
    {
      key: "school_class",
      label: "Classe",
      options: [
        { label: "Todas as classes", value: FILTER_ALL },
        ...[...classes.items]
          .filter((c) => !c.is_initiation && inYear.some((t) => t.school_class === c.id))
          .sort((a, b) => a.numero - b.numero)
          .map((c) => ({ value: c.id, label: `${c.numero}.ª classe` })),
      ],
    },
    {
      key: "course",
      label: "Curso",
      options: [
        { label: "Todos os cursos", value: FILTER_ALL },
        ...courses.items
          .filter((c) => inClass.some((t) => t.course === c.id))
          .map((c) => ({ value: c.id, label: c.nome })),
      ],
    },
    {
      key: "turma",
      label: "Turma",
      options: candidates.length
        ? candidates.map((t) => ({ value: t.id, label: turmaLabel(t, { classNumber: classNumber(t.school_class) }) }))
        : [{ value: FILTER_ALL, label: "Nenhuma turma" }],
    },
    trimesterField,
  ];

  const order = ["school_year", "school_class", "course", "turma"] as const;
  function select(key: string, value: string) {
    setSelection((current) => {
      const next = nextFilters(current, key, value);
      const index = order.indexOf(key as (typeof order)[number]);
      if (index >= 0) order.slice(index + 1).forEach((k) => delete next[k]);
      return next;
    });
    setView("all");
  }

  const students = pauta?.students ?? [];
  const filtered = students.filter(
    (s) =>
      (!rowFilters.genero || s.genero === rowFilters.genero) &&
      (!rowFilters.negativa ||
        (num(s.grades[rowFilters.negativa]?.mt) ?? passing) < passing) &&
      matchesSearch(query, s.nome, s.numero_processo),
  );
  const visible = view === "all" ? filtered : filtered.filter((s) => s.resultado === view);
  const countOf = (result: PautaResult) => filtered.filter((s) => s.resultado === result).length;

  const rowFields: FilterField[] = pauta
    ? [
        {
          key: "genero",
          label: "Género",
          options: [
            { label: "Todos", value: FILTER_ALL },
            { label: "Masculino", value: "Masculino" },
            { label: "Feminino", value: "Feminino" },
          ],
        },
        {
          key: "negativa",
          label: "Com negativa a",
          options: [
            { label: "Qualquer disciplina", value: FILTER_ALL },
            ...pauta.subjects.map((s) => ({ value: s.turma_disciplina_id, label: s.nome })),
          ],
        },
      ]
    : [];

  const activeCount =
    Object.values(selection).filter(Boolean).length + Object.values(rowFilters).filter(Boolean).length;
  const showComponents = detailed ? (["mac", "pp", "pt"] as const) : [];

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-col gap-4 print:hidden">
        <ListHeader
          title="Pauta trimestral"
          count={students.length}
          addLabel=""
          onFilter={() => setFiltersOpen((open) => !open)}
          filterOpen={filtersOpen}
          filterCount={activeCount}
          actions={
            <>
              <button
                type="button"
                onClick={() => setReload((n) => n + 1)}
                disabled={!turmaId || loading}
                className="flex h-10 items-center gap-2 rounded-md border bg-card pr-4 pl-3.5 text-[13px] transition-colors hover:bg-muted disabled:opacity-50"
              >
                <RefreshCw className={cn("size-4 text-muted-foreground", loading && "animate-spin")} />
                Atualizar
              </button>
              <button
                type="button"
                onClick={() => window.print()}
                disabled={!pauta}
                className="flex h-10 items-center gap-2 rounded-md border bg-card pr-4 pl-3.5 text-[13px] transition-colors hover:bg-muted disabled:opacity-50"
              >
                <Printer className="size-4 text-muted-foreground" />
                Imprimir / PDF
              </button>
              <button
                type="button"
                onClick={() => pauta && downloadCsv(pauta, visible)}
                disabled={!pauta}
                className="flex h-10 items-center gap-2 rounded-md bg-primary pr-4 pl-3.5 text-[13px] font-medium text-primary-foreground transition-colors hover:bg-primary/90 disabled:opacity-50"
              >
                <FileSpreadsheet className="size-4" />
                Exportar Excel
              </button>
            </>
          }
        />
        {filtersOpen && (
          <FilterPanel
            fields={[...selectionFields, ...rowFields]}
            values={{ ...selection, turma: turmaId, ...rowFilters }}
            onChange={(key, value) =>
              key in { genero: 1, negativa: 1 }
                ? setRowFilters((current) => nextFilters(current, key, value))
                : select(key, value)
            }
            onClear={() => {
              setSelection({});
              setRowFilters({});
              setView("all");
            }}
          />
        )}
      </div>

      {!turmaId ? (
        <Message>
          {scoped
            ? "Não dirige nenhuma turma neste ano letivo."
            : turmas.status === "loading"
            ? "A carregar as turmas…"
            : turmas.items.length === 0
              ? "Ainda não há turmas. Crie-as em Gestão académica → Turmas."
              : "Nenhuma turma corresponde aos filtros."}
        </Message>
      ) : loading && !pauta ? (
        <Message>A calcular a pauta…</Message>
      ) : error || !pauta ? (
        <Message tone="error">{error ?? "Não foi possível carregar a pauta."}</Message>
      ) : (
        <>
          <PautaPrintSheet pauta={pauta} />
          <ReportInfo
            className={`${pauta.turma.classe}.ª ${pauta.turma.nome}`}
            course={pauta.turma.curso}
            director={pauta.turma.diretor ?? "Sem director"}
            period={`${pauta.trimester.numero}.º trimestre · ${pauta.turma.ano_letivo}`}
            classMean={num(pauta.summary.media_turma)}
            passing={passing}
            status={
              pauta.summary.pendentes > 0 ? (
                <StatusBadge tone="pending">Notas em falta</StatusBadge>
              ) : pauta.trimester.status === "FECHADO" ? (
                <StatusBadge tone="positive">Fechada</StatusBadge>
              ) : (
                <StatusBadge tone="info">Completa · trimestre aberto</StatusBadge>
              )
            }
          />

          <section className="overflow-hidden rounded-lg border bg-card">
            <ListTabs<View>
              value={view}
              onChange={setView}
              tabs={[
                { key: "all", label: "Todos", count: filtered.length, tone: "primary" },
                { key: "APROVADO", label: "Aprovados", count: countOf("APROVADO"), tone: "positive" },
                { key: "RECURSO", label: "Recurso", count: countOf("RECURSO"), tone: "pending" },
                { key: "REPROVADO", label: "Reprovados", count: countOf("REPROVADO"), tone: "negative" },
                { key: "PENDENTE", label: "Pendentes", count: countOf("PENDENTE"), tone: "neutral" },
                ...(countOf("DESISTENTE") > 0
                  ? [{ key: "DESISTENTE" as const, label: "Desistentes", count: countOf("DESISTENTE"), tone: "info" as const }]
                  : []),
              ]}
            >
              <div className="ml-auto flex shrink-0 items-center gap-3 print:hidden">
                <label className="flex items-center gap-2 text-xs text-muted-foreground">
                  <input
                    type="checkbox"
                    checked={detailed}
                    onChange={(event) => setDetailed(event.target.checked)}
                    className="size-4 accent-primary"
                  />
                  MAC · PP · PT
                </label>
                <label className="flex h-9 w-56 items-center gap-2 rounded-md border bg-card px-3">
                  <Search className="size-4 shrink-0 text-muted-foreground" />
                  <input
                    type="search"
                    value={query}
                    onChange={(event) => setQuery(event.target.value)}
                    placeholder="Pesquisar nome ou processo"
                    className="w-full bg-transparent text-xs outline-none placeholder:text-muted-foreground"
                  />
                </label>
              </div>
            </ListTabs>

            {pauta.subjects.length === 0 ? (
              <Message bare>
                Esta turma ainda não tem disciplinas. Atribua-as em Gestão académica → Atribuir disciplinas.
              </Message>
            ) : (
              <div className="overflow-x-auto px-4 pt-4 sm:px-6">
                <Table className="text-[13px]">
                  <TableHeader className="[&_tr]:border-0">
                    <TableRow className="hover:bg-transparent">
                      <TableHead className="h-11 w-11 rounded-l-md bg-table-head pl-4 text-[11px] font-medium text-muted-foreground">
                        N.º
                      </TableHead>
                      <TableHead className="min-w-52 bg-table-head text-[11px] font-medium text-muted-foreground uppercase">
                        Estudante
                      </TableHead>
                      {pauta.subjects.map((s) => (
                        <TableHead
                          key={s.turma_disciplina_id}
                          colSpan={showComponents.length + 1}
                          className="bg-table-head px-1 text-center"
                        >
                          <span className="flex flex-col items-center gap-px leading-tight">
                            <abbr title={s.nome} className="text-[11px] font-semibold text-foreground no-underline">
                              {abbreviation(s.nome)}
                            </abbr>
                            <span className="max-w-24 truncate text-[10px] font-normal text-muted-foreground">
                              {detailed ? "MAC · PP · PT · MT" : s.nome}
                            </span>
                          </span>
                        </TableHead>
                      ))}
                      <TableHead className="w-16 bg-table-head text-center text-[11px] font-medium text-muted-foreground">
                        MÉDIA
                      </TableHead>
                      <TableHead className="w-12 bg-table-head text-center text-[11px] font-medium text-muted-foreground">
                        NEG.
                      </TableHead>
                      <TableHead className="w-28 rounded-r-md bg-table-head pr-4 text-center text-[11px] font-medium text-muted-foreground">
                        RESULTADO
                      </TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {visible.map((student) => (
                      <TableRow
                        key={student.enrollment_id}
                        className={cn("h-12", student.resultado === "PENDENTE" && "bg-pending-soft/35")}
                      >
                        <TableCell className="pl-4 text-xs text-muted-foreground">
                          {String(student.numero).padStart(2, "0")}
                        </TableCell>
                        <TableCell>
                          <span className="flex flex-col gap-0.5">
                            <span className="font-medium">{student.nome}</span>
                            <span className="text-[11px] text-muted-foreground">{student.numero_processo}</span>
                          </span>
                        </TableCell>
                        {pauta.subjects.map((s) => {
                          const grade = student.grades[s.turma_disciplina_id];
                          const mt = num(grade?.mt);
                          return [
                            ...showComponents.map((c) => (
                              <TableCell
                                key={`${s.turma_disciplina_id}-${c}`}
                                className={cn("px-1 text-center text-xs", gradeColor(num(grade?.[c])))}
                              >
                                {formatGrade(num(grade?.[c]), 0)}
                              </TableCell>
                            )),
                            <TableCell
                              key={s.turma_disciplina_id}
                              title={mt === null ? "Faltam componentes por lançar" : undefined}
                              className={cn(
                                "px-1 text-center",
                                detailed && "font-semibold",
                                mt === null ? "text-pending" : gradeColor(mt),
                              )}
                            >
                              {formatGrade(mt, 0)}
                            </TableCell>,
                          ];
                        })}
                        <TableCell className={cn("text-center font-bold", gradeColor(num(student.media)))}>
                          {formatGrade(num(student.media))}
                        </TableCell>
                        <TableCell
                          className={cn("text-center", student.negativas > 0 ? "text-negative" : "text-muted-foreground")}
                        >
                          {student.negativas}
                        </TableCell>
                        <TableCell className="pr-4 text-center">
                          <StatusBadge tone={RESULTS[student.resultado].tone}>
                            {RESULTS[student.resultado].label}
                          </StatusBadge>
                        </TableCell>
                      </TableRow>
                    ))}
                    {visible.length === 0 && (
                      <TableRow className="hover:bg-transparent">
                        <TableCell
                          colSpan={pauta.subjects.length * (showComponents.length + 1) + 5}
                          className="h-24 text-center text-muted-foreground"
                        >
                          {students.length === 0
                            ? "Esta turma não tem estudantes com matrícula ativa."
                            : "Nenhum estudante corresponde aos filtros."}
                        </TableCell>
                      </TableRow>
                    )}
                  </TableBody>
                  {students.length > 0 && (
                    <TableFooter className="bg-transparent">
                      <TableRow className="text-xs hover:bg-transparent">
                        <TableCell colSpan={2} className="pl-4 font-medium text-muted-foreground">
                          Média da disciplina · positivas / negativas
                        </TableCell>
                        {pauta.subjects.map((s) => (
                          <TableCell
                            key={s.turma_disciplina_id}
                            colSpan={showComponents.length + 1}
                            className="px-1 text-center"
                            title={s.professor ? `Professor: ${s.professor}` : undefined}
                          >
                            <span className="flex flex-col items-center gap-px">
                              <span className={cn("font-semibold", gradeColor(num(s.media)))}>
                                {formatGrade(num(s.media))}
                              </span>
                              <span className="text-[10px] text-muted-foreground">
                                <span className="text-positive">{s.positivas}</span> /{" "}
                                <span className="text-negative">{s.negativas}</span>
                                {s.pendentes > 0 && <span className="text-pending"> · {s.pendentes}?</span>}
                              </span>
                            </span>
                          </TableCell>
                        ))}
                        <TableCell className={cn("text-center font-bold", gradeColor(num(pauta.summary.media_turma)))}>
                          {formatGrade(num(pauta.summary.media_turma))}
                        </TableCell>
                        <TableCell colSpan={2} />
                      </TableRow>
                    </TableFooter>
                  )}
                </Table>
              </div>
            )}
            <p className="px-6 py-4 text-xs text-muted-foreground">
              MT = média trimestral de {pauta.required_components.join(", ")}, arredondada pela escala (
              {formatGrade(num(pauta.scale.min), 0)}–{formatGrade(num(pauta.scale.max), 0)}). Abaixo de{" "}
              {formatGrade(passing, 0)} a vermelho · — nota em falta. O resultado segue as regras da{" "}
              {pauta.turma.classe}.ª classe. Desistente: sem nenhuma nota no trimestre.
            </p>
          </section>

          {pauta.summary.pendentes > 0 && (
            <section className="flex flex-wrap items-center gap-4 rounded-lg border bg-card px-6 py-4 print:hidden">
              <span className="flex size-10 shrink-0 items-center justify-center rounded-lg bg-pending-soft">
                <CircleAlert className="size-[18px] text-pending" />
              </span>
              <div className="flex min-w-0 flex-1 flex-col gap-[3px]">
                <p className="text-[13px] font-semibold">
                  {pauta.summary.pendentes}{" "}
                  {pauta.summary.pendentes === 1 ? "estudante com notas em falta" : "estudantes com notas em falta"}
                </p>
                <p className="text-xs text-muted-foreground">
                  O resultado só é calculado quando todas as componentes do trimestre estão lançadas. Lance-as em
                  Lançamento de notas → Folha de lançamento.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setView("PENDENTE")}
                className="h-10 rounded-md border bg-card px-4 text-[13px] font-medium transition-colors hover:bg-muted"
              >
                Ver pendentes
              </button>
            </section>
          )}
        </>
      )}
    </div>
  );
}

function Message({
  children,
  tone,
  bare = false,
}: {
  children: React.ReactNode;
  tone?: "error";
  bare?: boolean;
}) {
  return (
    <p
      className={cn(
        "px-6 py-12 text-center text-sm",
        !bare && "rounded-lg border bg-card",
        tone === "error" ? "text-negative" : "text-muted-foreground",
      )}
    >
      {children}
    </p>
  );
}
