"use client";

import { useMemo, useState } from "react";

import { FilterSelect } from "@/components/shared/filter-select";
import { SummaryCards, type SummaryStat } from "@/components/shared/summary-cards";
import { useAdminDashboard } from "@/hooks/admin-dashboard/use-admin-dashboard";
import { useAllSchoolYears } from "@/hooks/academic/use-school-years";
import { useAllTurmas } from "@/hooks/academic/use-turmas";
import { useTeacherOptions } from "@/hooks/teachers/use-teacher-options";

import { LaunchStatusTable } from "./launch-status-table";
import { PerformanceChart, type PerformancePoint } from "./performance-chart";
import { compareText } from "@/lib/utils/compare-text";

const toNumber = (value: string | null | undefined) => {
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : null;
};

export function AdminDashboardView() {
  const schoolYears = useAllSchoolYears();
  const turmas = useAllTurmas();
  const teachers = useTeacherOptions();

  const [schoolYear, setSchoolYear] = useState<string | undefined>();
  const [trimester, setTrimester] = useState<string | undefined>();

  const params = useMemo(
    () => ({
      ...(schoolYear ? { school_year: schoolYear } : {}),
      ...(trimester ? { trimester } : {}),
    }),
    [schoolYear, trimester],
  );
  const { dashboard, status, error, refetch } = useAdminDashboard(params);
  const loading = status === "loading" || status === "idle";

  // O backend escolhe o ano mais recente e o trimestre aberto quando não há filtro.
  const filters = dashboard?.filters;
  const activeYear = schoolYear ?? filters?.school_year.id;
  const activeTrimester = trimester ?? filters?.trimester?.id;

  const yearOptions = useMemo(
    () =>
      [...schoolYears.items]
        .sort((a, b) => b.ano_inicio - a.ano_inicio)
        .map((year) => ({ label: `${year.ano_inicio}/${year.ano_fim}`, value: year.id })),
    [schoolYears.items],
  );

  const turmaOptions = useMemo(
    () =>
      turmas.items
        .filter((turma) => !activeYear || turma.school_year === activeYear)
        .sort(
          (a, b) =>
            Number(a.school_class_nome) - Number(b.school_class_nome) ||
            compareText(a.nome, b.nome, "pt"),
        )
        .map((turma) => ({
          label: `${turma.school_class_nome}.ª ${turma.nome} · ${turma.course_nome}`,
          value: turma.id,
        })),
    [turmas.items, activeYear],
  );

  const teacherOptions = useMemo(
    () =>
      [...teachers.items]
        .sort((a, b) => compareText(a.nome, b.nome, "pt"))
        .map((teacher) => ({ label: teacher.nome, value: teacher.id })),
    [teachers.items],
  );

  const summary = dashboard?.summary;
  const stats: SummaryStat[] = [
    {
      label: "Professores",
      value: summary?.teachers ?? "—",
      icon: "/images/teacher-avatar.png",
      avatar: true,
      hint: summary
        ? `${summary.launch.pending} lançamento${summary.launch.pending === 1 ? "" : "s"} pendente${summary.launch.pending === 1 ? "" : "s"}`
        : undefined,
    },
    {
      label: "Estudantes",
      value: summary?.students ?? "—",
      icon: "/icons/students.svg",
      hint: summary ? `${summary.students_enrolled.toLocaleString("pt-PT")} matriculados no ano` : undefined,
    },
    {
      label: "Turmas",
      value: summary?.turmas ?? "—",
      icon: "/icons/classes.svg",
      hint: filters ? `Ano lectivo ${filters.school_year.label}` : undefined,
    },
    {
      label: "Disciplinas",
      value: summary?.subjects ?? "—",
      icon: "/icons/subjects.svg",
      hint: summary
        ? `${Number(summary.launch.progress).toLocaleString("pt-PT")}% das notas lançadas`
        : undefined,
    },
  ];

  const chartData: PerformancePoint[] = (dashboard?.class_performance ?? []).map((item) => ({
    turma: `${item.school_class_numero}.ª ${item.turma_nome}`,
    course: item.course_nome,
    average: toNumber(item.average),
    approvalRate: toNumber(item.approval_rate) ?? 0,
    students: item.students,
  }));

  return (
    <div className="flex flex-col">
      <SummaryCards stats={stats} />

      <div className="mt-6 flex flex-wrap items-center justify-end gap-2">
        <FilterSelect
          label="Ano lectivo"
          value={activeYear ?? ""}
          options={yearOptions}
          placeholder="Ano lectivo"
          onChange={(value) => {
            setSchoolYear(value);
            setTrimester(undefined);
          }}
        />
        <FilterSelect
          label="Trimestre"
          value={activeTrimester ?? ""}
          options={(filters?.trimesters ?? []).map((item) => ({
            label: `${item.numero}.º trimestre${item.status === "ABERTO" ? " (aberto)" : ""}`,
            value: item.id,
          }))}
          placeholder="Trimestre"
          disabled={!filters?.trimesters.length}
          onChange={setTrimester}
        />
      </div>

      {status === "error" && (
        <div className="mt-4 rounded-md border border-destructive/30 bg-destructive/5 p-4 text-[13px]">
          <p className="text-destructive">{error}</p>
          <button type="button" onClick={() => void refetch()} className="mt-2 text-primary underline">
            Tentar novamente
          </button>
        </div>
      )}

      <div className="mt-4">
        <PerformanceChart
          data={chartData}
          passValue={toNumber(dashboard?.passing_value) ?? 10}
          trimester={filters?.trimester ?? null}
          trimesters={filters?.trimesters ?? []}
          yearLabel={filters?.school_year.label}
          loading={loading}
          onTrimesterChange={setTrimester}
        />
      </div>

      <div className="mt-7">
        <LaunchStatusTable
          schoolYear={activeYear}
          trimester={activeTrimester}
          turmaOptions={turmaOptions}
          teacherOptions={teacherOptions}
        />
      </div>
    </div>
  );
}
