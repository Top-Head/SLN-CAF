"use client";

import { useState } from "react";

import { GradeSheet, type GradeSheetOption } from "@/components/shared/assessments/grade-sheet";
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
import type { TurmaDisciplina } from "@/services/turma-disciplinas";
import { gradesStore } from "@/stores/use-grades.store";

type Filters = Partial<Record<"school_year" | "school_class" | "turma" | "subject" | "teacher", string>>;

/** Opções únicas (valor → texto) de um campo das turmas-disciplinas. */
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

/**
 * Folha de lançamento da direcção: qualquer turma-disciplina, escolhida com
 * filtros. As notas ficam em nome do professor da turma-disciplina.
 */
export function AdminGradeSheet() {
  const turmaDisciplinas = useAllTurmaDisciplinas();
  const grades = useResourceAll(gradesStore);
  const [filters, setFilters] = useState<Filters>({});
  const [filtersOpen, setFiltersOpen] = useState(true);

  const all = turmaDisciplinas.items;
  const launchedIds = new Set(grades.items.map((grade) => grade.turma_disciplina));
  const launched = all.filter((td) => launchedIds.has(td.id));
  // Cada filtro só oferece valores compatíveis com os anteriores.
  const inYear = launched.filter((td) => !filters.school_year || td.school_year === filters.school_year);
  const inClass = inYear.filter((td) => !filters.school_class || td.school_class === filters.school_class);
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
      key: "school_class",
      label: "Classe",
      options: [
        { label: "Todas as classes", value: FILTER_ALL },
        ...optionsOf(inYear, (td) => td.school_class, (td) =>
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

  const order = ["school_year", "school_class", "turma", "subject", "teacher"] as const;
  function setFilter(key: string, value: string) {
    setFilters((current) => {
      const next = nextFilters(current, key, value);
      // Mudar um filtro limpa os que dependem dele (ex.: outra classe → outra turma).
      order.slice(order.indexOf(key as (typeof order)[number]) + 1).forEach((k) => delete next[k]);
      return next;
    });
  }

  return (
    <GradeSheet
      // Mudar os filtros volta a escolher a primeira turma-disciplina visível.
      key={JSON.stringify(filters)}
      options={options}
      status={
        turmaDisciplinas.status === "error" || grades.status === "error"
          ? "error"
          : turmaDisciplinas.status === "success" && grades.status === "success"
            ? "success"
            : "loading"
      }
      error={turmaDisciplinas.error ?? grades.error}
      noOptionsMessage={
        all.length === 0
          ? "Ainda não há disciplinas atribuídas às turmas. Atribua-as em Gestão académica → Atribuir disciplinas."
          : launched.length === 0
            ? "Ainda não há notas lançadas para as disciplinas."
            : "Nenhuma turma-disciplina corresponde aos filtros."
      }
      toolbar={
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
            <FilterPanel
              fields={fields}
              values={filters}
              onChange={setFilter}
              onClear={() => setFilters({})}
            />
          )}
        </div>
      }
    />
  );
}
