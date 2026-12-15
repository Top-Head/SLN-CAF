"use client";

import { useMemo, useState } from "react";

import { ApprovalDonut } from "@/components/shared/statistics/approval-donut";
import { PerformanceTable } from "@/components/shared/statistics/performance-table";
import { SubjectAverageChart } from "@/components/shared/statistics/subject-average-chart";
import { SummaryCards } from "@/components/shared/summary-cards";
import { useStatisticsDashboard } from "@/hooks/statistics";
import { useAllSchoolYears } from "@/hooks/academic/use-school-years";
import { useAllTrimesters } from "@/hooks/assessments/use-trimesters";
import { useAllTurmas } from "@/hooks/academic/use-turmas";
import { useAllSubjects } from "@/hooks/academic/use-subjects";
import type { StatisticsDashboard } from "@/services/statistics";

import { StatisticsFilters } from "./statistics-filters";
import { compareText } from "@/lib/utils/compare-text";

const ALL = "all";

function toNum(v: string | null | undefined) {
  const n = Number(v);
  return Number.isFinite(n) ? n : 0;
}

function schoolYearLabel(sy: { ano_inicio: number; ano_fim: number }) {
  return `${sy.ano_inicio}/${sy.ano_fim}`;
}

function buildExport(d: StatisticsDashboard) {
  const lines: string[] = [];
  const f = d.filters;
  lines.push("Estatísticas");
  lines.push(`Ano lectivo;${f.school_year.label}`);
  lines.push(`Trimestre;${f.trimester.numero}º`);
  lines.push(`Turma;${f.turma?.nome ?? "Todas"}`);
  lines.push(`Disciplina;${f.subject?.nome ?? "Todas"}`);
  lines.push("");
  lines.push("Indicador;Valor");
  lines.push(`Alunos;${d.counters.students}`);
  lines.push(`Avaliações registadas;${d.counters.assessments}`);
  lines.push(`Aprovados;${d.counters.approved}`);
  lines.push(`Reprovados;${d.counters.reproved}`);
  lines.push(`Sem avaliação;${d.counters.unassessed}`);
  lines.push("");
  lines.push("Disciplina;Média;Estado;Avaliados");
  d.subject_averages.forEach((s) =>
    lines.push(`${s.subject_name};${s.average ?? ""};${s.status};${s.students_evaluated}`),
  );
  lines.push("");
  lines.push("Turma;Curso;Alunos;Média;Aprovados;Reprovados;Sem avaliação;Taxa aprovação");
  d.class_performance.forEach((c) =>
    lines.push(
      `${c.turma_nome};${c.course_nome};${c.students};${c.average ?? ""};${c.approved};${c.reproved};${c.unassessed};${c.approval_rate}`,
    ),
  );
  return "\uFEFF" + lines.join("\n");
}

function downloadCsv(name: string, content: string) {
  const blob = new Blob([content], { type: "text/csv;charset=utf-8;" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = name;
  a.click();
  URL.revokeObjectURL(url);
}

export function StatisticsView() {
  const schoolYears = useAllSchoolYears();
  const trimesters = useAllTrimesters();
  const turmas = useAllTurmas();
  const subjects = useAllSubjects();

  const [schoolYear, setSchoolYear] = useState(ALL);
  const [trimester, setTrimester] = useState(ALL);
  const [turma, setTurma] = useState(ALL);
  const [subject, setSubject] = useState(ALL);

  const schoolYearOpts = useMemo(
    () => [...schoolYears.items]
      .sort((a, b) => b.ano_inicio - a.ano_inicio)
      .map((sy) => ({ label: schoolYearLabel(sy), value: sy.id })),
    [schoolYears.items],
  );

  const effectiveSchoolYear =
    schoolYear !== ALL && schoolYears.items.some((sy) => sy.id === schoolYear)
      ? schoolYear
      : schoolYearOpts[0]?.value ?? ALL;

  const trimesterOptions = useMemo(() => {
    const list = effectiveSchoolYear === ALL
      ? trimesters.items
      : trimesters.items.filter((t) => t.school_year === effectiveSchoolYear);
    return [...list].sort((a, b) => a.numero - b.numero);
  }, [effectiveSchoolYear, trimesters.items]);

  const effectiveTrimester = useMemo(() => {
    if (trimesterOptions.length === 0) return ALL;
    if (trimesterOptions.some((t) => t.id === trimester)) return trimester;
    const open = trimesterOptions.find((t) => t.status === "ABERTO");
    return (open ?? trimesterOptions[trimesterOptions.length - 1]).id;
  }, [trimester, trimesterOptions]);

  const params = useMemo(
    () => ({
      ...(effectiveSchoolYear !== ALL ? { school_year: effectiveSchoolYear } : {}),
      ...(effectiveTrimester !== ALL ? { trimester: effectiveTrimester } : {}),
      ...(turma !== ALL ? { turma } : {}),
      ...(subject !== ALL ? { subject } : {}),
    }),
    [effectiveSchoolYear, effectiveTrimester, turma, subject],
  );

  const { dashboard, status, error, refetch } = useStatisticsDashboard(params);

  const trimesterOpts = useMemo(
    () => trimesterOptions.map((t) => ({ label: `${t.numero}º Trimestre`, value: t.id })),
    [trimesterOptions],
  );
  const turmaOpts = useMemo(
    () => [{ label: "Todas as turmas", value: ALL }, ...[...turmas.items]
      .sort((a, b) => compareText(a.nome, b.nome, "pt"))
      .map((t) => ({ label: t.nome, value: t.id }))],
    [turmas.items],
  );
  const subjectOpts = useMemo(
    () => [{ label: "Todas as disciplinas", value: ALL }, ...[...subjects.items]
      .sort((a, b) => compareText(a.nome, b.nome, "pt"))
      .map((s) => ({ label: s.nome, value: s.id }))],
    [subjects.items],
  );

  const handleExport = () => {
    if (!dashboard) return;
    const name = `estatisticas-${dashboard.filters.school_year.label.replace("/", "-")}-t${dashboard.filters.trimester.numero}.csv`;
    downloadCsv(name, buildExport(dashboard));
  };

  const summary = dashboard
    ? [
        { label: "Alunos", value: dashboard.counters.students, icon: "/images/teacher-avatar.png", avatar: true as const },
        { label: "Avaliações registadas", value: dashboard.counters.assessments, icon: "/icons/evaluations.svg", tone: "positive" as const },
        { label: "Aprovados", value: dashboard.counters.approved, icon: "/icons/thumbs-up.svg", tone: "positive" as const, iconSize: 24 },
        { label: "Reprovados", value: dashboard.counters.reproved, icon: "/icons/thumbs-down.svg", iconSize: 24 },
      ]
    : [];

  const averages = (dashboard?.subject_averages ?? [])
    .filter((s) => s.average !== null)
    .map((s) => ({ subject: s.subject_name, average: toNum(s.average) }));

  const passValue = toNum(dashboard?.passing_value) || 10;

  const performance = (dashboard?.class_performance ?? []).map((c) => ({
    name: c.turma_nome,
    detail: c.course_nome,
    students: c.students,
    average: toNum(c.average),
    passed: c.approved,
    failed: c.reproved,
  }));

  return (
    <div className="flex flex-col gap-6">
      <SummaryCards
        stats={summary.length ? summary : [
          { label: "Alunos", value: "—", icon: "/images/teacher-avatar.png", avatar: true },
          { label: "Avaliações registadas", value: "—", icon: "/icons/evaluations.svg", tone: "positive" },
          { label: "Aprovados", value: "—", icon: "/icons/thumbs-up.svg", tone: "positive", iconSize: 24 },
          { label: "Reprovados", value: "—", icon: "/icons/thumbs-down.svg", iconSize: 24 },
        ]}
        className="gap-[30px]"
      />
      <StatisticsFilters
        schoolYears={schoolYearOpts}
        trimesters={trimesterOpts}
        classes={turmaOpts}
        subjects={subjectOpts}
        schoolYear={effectiveSchoolYear}
        trimester={effectiveTrimester}
        turma={turma}
        subject={subject}
        onSchoolYear={(v) => { setSchoolYear(v); setTrimester(ALL); }}
        onTrimester={setTrimester}
        onTurma={setTurma}
        onSubject={setSubject}
        onExport={handleExport}
      />

      {status === "error" && (
        <div className="rounded-md border border-destructive/30 bg-destructive/5 p-4 text-[13px]">
          <p className="text-destructive">{error}</p>
          <button type="button" onClick={refetch} className="mt-2 text-primary underline">
            Tentar novamente
          </button>
        </div>
      )}

      {status === "loading" && !dashboard && (
        <p className="text-[13px] text-muted-foreground">A carregar estatísticas…</p>
      )}

      {dashboard && (
        <>
          <div className="grid grid-cols-1 gap-6 xl:grid-cols-[minmax(0,1.9fr)_minmax(0,1fr)]">
            <SubjectAverageChart data={averages} passValue={passValue} />
            <ApprovalDonut
              approval={{
                passed: dashboard.approval_rate.approved,
                failed: dashboard.approval_rate.reproved,
                other: dashboard.approval_rate.unassessed,
              }}
              subtitle={`Resultados de ${dashboard.approval_rate.total} alunos no ${dashboard.filters.trimester.numero}º trimestre`}
            />
          </div>
          <PerformanceTable
            title="Desempenho por turma"
            description={`Média geral e taxa de aprovação de cada turma no ${dashboard.filters.trimester.numero}º trimestre`}
            rows={performance}
            labels={{
              name: "Turma",
              average: "Média geral",
              passed: "Aprovados",
              failed: "Reprovados",
              rate: "Taxa de aprovação",
            }}
            link={{ href: "/pautas", label: "Ver pautas" }}
          />
        </>
      )}
    </div>
  );
}
