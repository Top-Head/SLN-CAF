"use client";

import { useSearchParams } from "next/navigation";

import { GradeSheet } from "@/components/shared/assessments/grade-sheet";
import { useTurmaDisciplinaFilters } from "@/components/shared/assessments/use-turma-disciplina-filters";

const miniPautaHref = (turmaDisciplinaId: string) =>
  `/mini-pautas?turmaDisciplina=${encodeURIComponent(turmaDisciplinaId)}`;

/**
 * Folha de lançamento da direcção: qualquer turma-disciplina, escolhida com
 * filtros. As notas ficam em nome do professor da turma-disciplina.
 */
export function AdminGradeSheet() {
  const fromUrl = useSearchParams().get("turmaDisciplina") ?? undefined;
  const { options, status, error, filtersKey, hasAny, toolbar } = useTurmaDisciplinaFilters();

  return (
    <GradeSheet
      // Mudar os filtros volta a escolher a primeira turma-disciplina visível.
      key={filtersKey}
      options={options}
      status={status}
      error={error}
      initialTurmaDisciplina={fromUrl}
      miniPautaHref={miniPautaHref}
      noOptionsMessage={
        hasAny
          ? "Nenhuma turma-disciplina corresponde aos filtros."
          : "Ainda não há disciplinas atribuídas às turmas. Atribua-as em Gestão académica → Atribuir disciplinas."
      }
      toolbar={toolbar}
    />
  );
}
