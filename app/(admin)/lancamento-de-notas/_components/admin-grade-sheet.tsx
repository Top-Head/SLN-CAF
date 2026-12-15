"use client";

import { useSearchParams } from "next/navigation";

import { GradeSheet } from "@/components/shared/assessments/grade-sheet";
import { useTurmaDisciplinaFilters } from "@/components/shared/assessments/use-turma-disciplina-filters";

const miniPautaHref = (turmaDisciplinaId: string) =>
  `/mini-pautas?turmaDisciplina=${encodeURIComponent(turmaDisciplinaId)}`;

/**
 * Folha de lançamento da direcção: turmas-disciplinas com notas lançadas,
 * escolhidas com filtros. As notas ficam em nome do professor da turma-disciplina.
 */
export function AdminGradeSheet() {
  const fromUrl = useSearchParams().get("turmaDisciplina") ?? undefined;
  const { options, status, error, filtersKey, emptyMessage, toolbar } = useTurmaDisciplinaFilters();

  return (
    <GradeSheet
      // Mudar os filtros volta a escolher a primeira turma-disciplina visível.
      key={filtersKey}
      options={options}
      status={status}
      error={error}
      initialTurmaDisciplina={fromUrl}
      miniPautaHref={miniPautaHref}
      noOptionsMessage={emptyMessage}
      toolbar={toolbar}
    />
  );
}
