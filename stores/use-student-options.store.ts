"use client";

import { getAllStudents } from "@/services/students";
import type { Student, StudentListParams } from "@/services/students";
import type { EnrollmentStatus } from "@/services/enrollments";
import type { Turma } from "@/services/turmas";
import { createResourceStore } from "@/stores/create-resource-store";
import { enrollmentsStore } from "@/stores/use-enrollments.store";
import { turmasStore } from "@/stores/use-turmas.store";
import { compareText } from "@/lib/utils/compare-text";

/** Matrícula reduzida ao que os filtros offline precisam. */
type EnrollmentFacts = {
  turma: string;
  school_year: string;
  school_class: string | null;
  status: EnrollmentStatus;
};

const ENROLLMENT_KEYS = ["school_year", "school_class", "turma", "enrollment"] as const;

let index: Map<string, EnrollmentFacts[]> | null = null;
let indexStarted = false;

export function needsEnrollmentIndex(params: StudentListParams) {
  return ENROLLMENT_KEYS.some((key) => Boolean(params[key]));
}

function rebuildIndex() {
  const turmas = new Map<string, Turma>(turmasStore.getState().all.map((t) => [t.id, t]));
  const next = new Map<string, EnrollmentFacts[]>();
  for (const e of enrollmentsStore.getState().all) {
    const facts: EnrollmentFacts = {
      turma: e.turma,
      school_year: e.school_year,
      school_class: turmas.get(e.turma)?.school_class ?? null,
      status: e.status ?? "ATIVA",
    };
    next.set(e.student, [...(next.get(e.student) ?? []), facts]);
  }
  index = next;
  studentOptionsStore.refresh();
}

/**
 * Offline, os filtros por turma/ano/classe precisam das matrículas e turmas
 * locais. Carrega-as (uma vez) e recalcula a lista sempre que mudarem.
 */
export function ensureEnrollmentIndex() {
  if (indexStarted) return;
  indexStarted = true;
  let lastEnrollments: unknown = null;
  let lastTurmas: unknown = null;
  const onChange = () => {
    const enrollments = enrollmentsStore.getState().all;
    const turmas = turmasStore.getState().all;
    if (enrollments === lastEnrollments && turmas === lastTurmas) return;
    lastEnrollments = enrollments;
    lastTurmas = turmas;
    rebuildIndex();
  };
  enrollmentsStore.subscribe(onChange);
  turmasStore.subscribe(onChange);
  void enrollmentsStore.fetchAll();
  void turmasStore.fetchAll();
  onChange();
}

/** Mesmas regras do `StudentFilterBackend`, para a lista funcionar offline. */
function matchesFilters(student: Student, params: StudentListParams) {
  if (params.genero && student.genero !== params.genero) return false;
  if (!needsEnrollmentIndex(params)) return true;

  const enrollments = index?.get(student.id) ?? [];
  if (params.school_year || params.school_class || params.turma) {
    const match = enrollments.some(
      (e) =>
        e.status !== "ANULADA" &&
        (!params.school_year || e.school_year === params.school_year) &&
        (!params.school_class || e.school_class === params.school_class) &&
        (!params.turma || e.turma === params.turma),
    );
    if (!match) return false;
  }
  if (params.enrollment) {
    const active = enrollments.some((e) => e.status === "ATIVA");
    if (active !== (params.enrollment === "with")) return false;
  }
  return true;
}

export const studentOptionsStore = createResourceStore<Student, StudentListParams>({
  fetchPage: (params, token) => getAllStudents(params, token),
  errorMessage: "Não foi possível carregar os estudantes.",
  offline: {
    resource: "students",
    filter: matchesFilters,
    searchText: (s) => [s.nome, s.numero_processo],
    compare: (a, b) => compareText(a.nome, b.nome, "pt"),
  },
});
