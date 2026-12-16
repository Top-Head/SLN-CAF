import type { Pauta } from "@/services/pautas";

import type { AttentionStudent } from "./attention-students";

export type SubjectStatus = "done" | "ongoing" | "not-started";

export type ClassSubject = {
  id: string;
  name: string;
  teacher: string | null;
  launched: number;
  average: number | null;
  passed: number;
  failed: number;
};

export const toNumber = (value: string | null | undefined) =>
  value === null || value === undefined ? null : Number(value);

export function classSubjects(pauta: Pauta): ClassSubject[] {
  const size = pauta.students.length;
  return pauta.subjects.map((s) => ({
    id: s.turma_disciplina_id,
    name: s.nome,
    teacher: s.professor,
    launched: Math.max(0, size - s.pendentes),
    average: toNumber(s.media),
    passed: s.positivas,
    failed: s.negativas,
  }));
}

export function subjectStatus({ launched }: ClassSubject, size: number): SubjectStatus {
  if (launched === 0) return "not-started";
  return launched >= size ? "done" : "ongoing";
}

export function attentionStudents(pauta: Pauta, limit = 6): AttentionStudent[] {
  const passing = Number(pauta.scale.passing);
  const names = new Map(pauta.subjects.map((s) => [s.turma_disciplina_id, s.nome]));
  return pauta.students
    .map((student) => ({
      name: student.nome,
      subjects: Object.entries(student.grades)
        .filter(([, grade]) => {
          const mt = toNumber(grade.mt);
          return mt !== null && mt < passing;
        })
        .map(([id]) => names.get(id) ?? "Disciplina"),
    }))
    .filter((s) => s.subjects.length > 0)
    .sort((a, b) => b.subjects.length - a.subjects.length || a.name.localeCompare(b.name))
    .slice(0, limit);
}

export function genderCounts(pauta: Pauta) {
  const female = pauta.students.filter((s) => s.genero?.toLowerCase().startsWith("f")).length;
  const male = pauta.students.filter((s) => s.genero?.toLowerCase().startsWith("m")).length;
  return { female, male };
}
