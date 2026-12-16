"use client";

import { useState } from "react";

import type { GradeSheetOption } from "@/components/shared/assessments/grade-sheet";
import {
  FILTER_ALL,
  FilterPanel,
  nextFilters,
  type FilterField,
} from "@/components/shared/filter-panel";
import { ListHeader } from "@/components/shared/list-header";
import { useAllTurmaDisciplinas } from "@/hooks/academic/use-turma-disciplinas";
import { useResourceAll } from "@/hooks/resources/use-resource";
import { compareText } from "@/lib/utils/compare-text";
import { SCHOOL_CYCLES, schoolCycleOf } from "@/lib/utils/school-cycle";
import type { TurmaDisciplina } from "@/services/turma-disciplinas";
import { gradesStore } from "@/stores/use-grades.store";

type Filters = Partial<
  Record<"school_year" | "cycle" | "course" | "school_class" | "turma" | "subject" | "teacher", string>
>;

const ORDER = ["school_year", "cycle", "course", "school_class", "turma", "subject", "teacher"] as const;

function optionsOf(
  items: TurmaDisciplina[],
  value: (td: TurmaDisciplina) => string,
  label: (td: TurmaDisciplina) => string | null | undefined,
  compare: (a: { label: string }, b: { label: string }) => number = (a, b) =>
    compareText(a.label, b.label, "pt", { numeric: true }),
) {
  const seen = new Map<string, string>();
  for (const td of items) {
    const text = label(td);
    if (text && !seen.has(value(td))) seen.set(value(td), text);
  }
  return [...seen].map(([v, l]) => ({ value: v, label: l })).sort(compare);
}

export function useTurmaDisciplinaFilters() {
  const turmaDisciplinas = useAllTurmaDisciplinas();
  const grades = useResourceAll(gradesStore);
  const [filters, setFilters] = useState<Filters>({});
  const [filtersOpen, setFiltersOpen] = useState(true);

  const all = turmaDisciplinas.items;
  const launchedIds = new Set(grades.items.map((grade) => grade.turma_disciplina));
  const launched = all.filter((td) => launchedIds.has(td.id));
  const inYear = launched.filter((td) => !filters.school_year || td.school_year === filters.school_year);
  const inCycle = inYear.filter((td) => !filters.cycle || schoolCycleOf(td.school_class_numero) === filters.cycle);
  const inCourse = inCycle.filter((td) => !filters.course || td.course === filters.course);
  const inClass = inCourse.filter((td) => !filters.school_class || td.school_class === filters.school_class);
  const inTurma = inClass.filter((td) => !filters.turma || td.turma === filters.turma);
  const inSubject = inTurma.filter((td) => !filters.subject || td.subject === filters.subject);
  const visible = inSubject.filter((td) => !filters.teacher || td.teacher === filters.teacher);

  const fields: FilterField[] = [
    {
      key: "school_year",
      label: "Ano letivo",
      options: [
        { label: "Todos os anos", value: FILTER_ALL },
        ...optionsOf(launched, (td) => td.school_year, (td) => td.school_year_label, (a, b) =>
          b.label.localeCompare(a.label),
        ),
      ],
    },
    {
      key: "cycle",
      label: "Ciclo",
      options: [
        { label: "Todos os ciclos", value: FILTER_ALL },
        ...SCHOOL_CYCLES.filter((cycle) =>
          inYear.some((td) => schoolCycleOf(td.school_class_numero) === cycle.value),
        ),
      ],
    },
    {
      key: "course",
      label: "Curso",
      options: [
        { label: "Todos os cursos", value: FILTER_ALL },
        ...optionsOf(inCycle, (td) => td.course, (td) => td.course_nome),
      ],
    },
    {
      key: "school_class",
      label: "Classe",
      options: [
        { label: "Todas as classes", value: FILTER_ALL },
        ...optionsOf(inCourse, (td) => td.school_class, (td) =>
          td.school_class_numero ? `${td.school_class_numero}.ª classe` : null,
        ),
      ],
    },
    {
      key: "turma",
      label: "Turma",
      options: [
        { label: "Todas as turmas", value: FILTER_ALL },
        ...optionsOf(inClass, (td) => td.turma, (td) =>
          td.turma_nome
            ? [td.school_class_numero ? `${td.school_class_numero}.ª` : null, td.turma_nome, td.school_year_label]
                .filter(Boolean)
                .join(" · ")
            : null,
        ),
      ],
    },
    {
      key: "subject",
      label: "Disciplina",
      options: [
        { label: "Todas as disciplinas", value: FILTER_ALL },
        ...optionsOf(inTurma, (td) => td.subject, (td) => td.subject_nome),
      ],
    },
    {
      key: "teacher",
      label: "Professor",
      options: [
        { label: "Todos os professores", value: FILTER_ALL },
        ...optionsOf(inSubject, (td) => td.teacher, (td) => td.teacher_nome),
      ],
    },
  ];

  const options: GradeSheetOption[] = visible.map((td) => ({
    id: td.id,
    turma: td.turma_nome ?? "",
    disciplina: td.subject_nome ?? "",
    classe: td.school_class_numero ?? 0,
    ano_letivo: td.school_year_label ?? "",
    professor: td.teacher_nome || undefined,
  }));

  function setFilter(key: string, value: string) {
    setFilters((current) => {
      const next = nextFilters(current, key, value);
      ORDER.slice(ORDER.indexOf(key as (typeof ORDER)[number]) + 1).forEach((k) => delete next[k]);
      return next;
    });
  }

  const toolbar = (
    <div className="flex flex-col gap-4">
      <ListHeader
        title="Turmas e disciplinas"
        count={visible.length}
        addLabel=""
        onFilter={() => setFiltersOpen((open) => !open)}
        filterOpen={filtersOpen}
        filterCount={Object.values(filters).filter(Boolean).length}
      />
      {filtersOpen && (
        <FilterPanel fields={fields} values={filters} onChange={setFilter} onClear={() => setFilters({})} />
      )}
    </div>
  );

  const status =
    turmaDisciplinas.status === "error" || grades.status === "error"
      ? ("error" as const)
      : turmaDisciplinas.status === "success" && grades.status === "success"
        ? ("success" as const)
        : ("loading" as const);

  return {
    options,
    status,
    error: turmaDisciplinas.error ?? grades.error,
    filtersKey: JSON.stringify(filters),
    emptyMessage:
      all.length === 0
        ? "Ainda não há disciplinas atribuídas às turmas. Atribua-as em Gestão académica → Atribuir disciplinas."
        : launched.length === 0
          ? "Ainda não há notas lançadas para as disciplinas."
          : "Nenhuma turma-disciplina corresponde aos filtros.",
    toolbar,
  };
}
