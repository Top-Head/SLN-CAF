"use client";

import { MiniPautaView } from "@/components/shared/assessments/mini-pauta-view";
import { useTurmaDisciplinaFilters } from "@/components/shared/assessments/use-turma-disciplina-filters";

const launchHref = (turmaDisciplinaId?: string) =>
  turmaDisciplinaId
    ? `/lancamento-de-notas?turmaDisciplina=${encodeURIComponent(turmaDisciplinaId)}`
    : "/lancamento-de-notas";

/**
 * Direcção: a mini-pauta de qualquer turma-disciplina (todas as turmas e
 * professores), escolhida com os mesmos filtros da folha de lançamento.
 */
export function AdminMiniPautas() {
  const { options, status, error, hasAny, toolbar } = useTurmaDisciplinaFilters();
  return (
    <MiniPautaView
      options={options}
      optionsStatus={status}
      optionsError={error}
      launchHref={launchHref}
      toolbar={toolbar}
      noOptionsMessage={
        hasAny
          ? "Nenhuma turma-disciplina corresponde aos filtros."
          : "Ainda não há disciplinas atribuídas às turmas. Atribua-as em Gestão académica → Atribuir disciplinas."
      }
    />
  );
}
