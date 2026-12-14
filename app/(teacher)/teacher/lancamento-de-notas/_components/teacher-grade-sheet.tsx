"use client";

import { GradeSheet } from "@/components/shared/assessments/grade-sheet";
import { useTeacherClasses } from "@/hooks/teacher-dashboard/use-teacher-dashboard";

import { miniPautaHref } from "../../_lib/teacher-api";

/** Folha de lançamento do professor: só as turmas-disciplinas que lhe foram atribuídas. */
export function TeacherGradeSheet({
  initialTurmaDisciplina,
  onOpenMiniPauta,
  onTurmaDisciplinaChange,
}: {
  initialTurmaDisciplina?: string;
  onOpenMiniPauta?: (turmaDisciplinaId: string) => void;
  onTurmaDisciplinaChange?: (turmaDisciplinaId: string) => void;
}) {
  const classes = useTeacherClasses();
  return (
    <GradeSheet
      options={classes.items}
      status={classes.status}
      error={classes.error}
      initialTurmaDisciplina={initialTurmaDisciplina}
      miniPautaHref={miniPautaHref}
      onOpenMiniPauta={onOpenMiniPauta}
      onTurmaDisciplinaChange={onTurmaDisciplinaChange}
      enforceDeadlines
      noOptionsMessage="Ainda não tem turmas e disciplinas atribuídas. A direcção tem de lhe atribuir uma disciplina numa turma (turma-disciplina)."
    />
  );
}
