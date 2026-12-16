"use client";

import { useSearchParams } from "next/navigation";

import { GradeSheet } from "@/components/shared/assessments/grade-sheet";
import { useTurmaDisciplinaFilters } from "@/components/shared/assessments/use-turma-disciplina-filters";

const miniPautaHref = (turmaDisciplinaId: string) =>
  `/mini-pautas?turmaDisciplina=${encodeURIComponent(turmaDisciplinaId)}`;

export function AdminGradeSheet() {
  const fromUrl = useSearchParams().get("turmaDisciplina") ?? undefined;
  const { options, status, error, filtersKey, emptyMessage, toolbar } = useTurmaDisciplinaFilters();

  return (
    <GradeSheet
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
