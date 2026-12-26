"use client";

import { Download } from "lucide-react";

import { FilterSelect } from "@/components/shared/filter-select";
import { PageContext } from "@/components/shared/page-context";

type Option = { label: string; value: string };

type StatisticsFiltersProps = {
  schoolYears: Option[];
  trimesters: Option[];
  classes: Option[];
  subjects: Option[];
  schoolYear: string;
  trimester: string;
  turma: string;
  subject: string;
  onSchoolYear: (v: string) => void;
  onTrimester: (v: string) => void;
  onTurma: (v: string) => void;
  onSubject: (v: string) => void;
  onExport: () => void;
};

export function StatisticsFilters({
  schoolYears,
  trimesters,
  classes,
  subjects,
  schoolYear,
  trimester,
  turma,
  subject,
  onSchoolYear,
  onTrimester,
  onTurma,
  onSubject,
  onExport,
}: StatisticsFiltersProps) {
  const yearLabel = schoolYears.find((o) => o.value === schoolYear)?.label ?? "—";
  const trimesterLabel = trimesters.find((o) => o.value === trimester)?.label;

  return (
    <div data-tour="estatisticas-filtros" className="flex flex-wrap items-center gap-3">
      <PageContext
        title="Visão geral"
        subtitle={trimesterLabel ? `Ano lectivo ${yearLabel} · ${trimesterLabel.toLowerCase()}` : `Ano lectivo ${yearLabel}`}
      />
      <FilterSelect label="Ano lectivo" value={schoolYear} options={schoolYears} onChange={onSchoolYear} placeholder="Ano lectivo" />
      <FilterSelect label="Trimestre" value={trimester} options={trimesters} onChange={onTrimester} placeholder="Trimestre" />
      <FilterSelect label="Turma" value={turma} options={classes} onChange={onTurma} placeholder="Turma" />
      <FilterSelect label="Disciplina" value={subject} options={subjects} onChange={onSubject} placeholder="Disciplina" />
      <button
        type="button"
        onClick={onExport}
        className="flex h-10 items-center gap-2 rounded-md bg-primary px-4 text-[13px] font-medium text-primary-foreground transition-colors hover:bg-primary/90"
      >
        <Download className="size-4" />
        Exportar relatório
      </button>
    </div>
  );
}
