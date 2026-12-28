"use client";

import { useMemo } from "react";

import { useAllEnrollments } from "@/hooks/academic/use-enrollments";
import { useAllTurmaDisciplinas } from "@/hooks/academic/use-turma-disciplinas";
import { useAllTrimesters } from "@/hooks/assessments/use-trimesters";

type Launch = {
  enrollment: string;
  turma_disciplina: string;
  trimester?: string;
  student_nome: string;
  subject_nome: string;
  school_class_numero: number;
  turma: string;
};

/** As notas ainda por enviar só têm identificadores: completa-as com os nomes. */
export function useNamedGrades<T extends Launch>(items: T[]): T[] {
  const enrollments = useAllEnrollments().items;
  const turmaDisciplinas = useAllTurmaDisciplinas().items;
  const trimesters = useAllTrimesters().items;

  return useMemo(() => {
    const enrollmentById = new Map(enrollments.map((e) => [e.id, e]));
    const subjectById = new Map(turmaDisciplinas.map((td) => [td.id, td]));
    const trimesterById = new Map(trimesters.map((t) => [t.id, t]));

    return items.map((item) => {
      if (item.student_nome && item.subject_nome) return item;
      const enrollment = enrollmentById.get(item.enrollment);
      const subject = subjectById.get(item.turma_disciplina);
      const trimester = item.trimester ? trimesterById.get(item.trimester) : undefined;
      return {
        ...item,
        student_nome: item.student_nome || enrollment?.student_nome || "",
        subject_nome: item.subject_nome || subject?.subject_nome || "",
        turma: item.turma || enrollment?.turma || "",
        turma_nome: enrollment?.turma_nome ?? subject?.turma_nome ?? "",
        school_class_numero:
          item.school_class_numero ?? enrollment?.school_class_numero ?? subject?.school_class_numero,
        ...(trimester && { trimester_numero: trimester.numero }),
      };
    });
  }, [items, enrollments, turmaDisciplinas, trimesters]);
}
