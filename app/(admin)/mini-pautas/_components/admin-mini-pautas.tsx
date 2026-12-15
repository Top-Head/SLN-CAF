"use client";

import { MiniPautaView } from "@/components/shared/assessments/mini-pauta-view";
import { useTurmaDisciplinaFilters } from "@/components/shared/assessments/use-turma-disciplina-filters";

const launchHref = (turmaDisciplinaId?: string) =>
  turmaDisciplinaId
    ? `/lancamento-de-notas?turmaDisciplina=${encodeURIComponent(turmaDisciplinaId)}`
    : "/lancamento-de-notas";

/**
 * Direcção: a mini-pauta de qualquer turma-disciplina com notas lançadas
 * (todas as turmas e professores), com os mesmos filtros da folha de lançamento.
 */
export function AdminMiniPautas() {
  const { options, status, error, emptyMessage, toolbar } = useTurmaDisciplinaFilters();
  return (
    <MiniPautaView
      options={options}
      optionsStatus={status}
      optionsError={error}
      launchHref={launchHref}
      toolbar={toolbar}
      noOptionsMessage={emptyMessage}
    />
  );
}
