"use client";

import { MiniPautaView } from "@/components/shared/assessments/mini-pauta-view";
import { useTeacherClasses } from "@/hooks/teacher-dashboard/use-teacher-dashboard";

const launchHref = (turmaDisciplinaId?: string) =>
  turmaDisciplinaId
    ? `/teacher/lancamento-de-notas?turmaDisciplina=${encodeURIComponent(turmaDisciplinaId)}`
    : "/teacher/lancamento-de-notas";

/** Mini-pautas das turmas-disciplinas atribuídas ao professor. */
export function TeacherMiniPautas() {
  const classes = useTeacherClasses();
  return (
    <MiniPautaView
      options={classes.items}
      optionsStatus={classes.status}
      optionsError={classes.error}
      launchHref={launchHref}
      noOptionsMessage="Ainda não tem turmas e disciplinas atribuídas. A direcção tem de lhe atribuir uma disciplina numa turma (turma-disciplina)."
    />
  );
}
