"use client";

import { getAllTeachers } from "@/services/teachers";
import type { Teacher, TeacherListParams, TeacherPresenceFilter } from "@/services/teachers";
import { createResourceStore } from "@/stores/create-resource-store";
import { compareText } from "@/lib/utils/compare-text";

function matchesPresence(value: string | null | undefined, filter?: TeacherPresenceFilter) {
  if (!filter) return true;
  const filled = Boolean(value?.trim());
  return filter === "with" ? filled : !filled;
}

/** Mesmas regras do `TeacherFilterBackend`, para a lista funcionar offline. */
function matchesFilters(teacher: Teacher, params: TeacherListParams) {
  if (params.genero && teacher.genero !== params.genero) return false;
  if (params.active && String(teacher.active ?? true) !== params.active) return false;
  return matchesPresence(teacher.email, params.email) && matchesPresence(teacher.bi, params.bi);
}

export const teacherOptionsStore = createResourceStore<Teacher, TeacherListParams>({
  fetchPage: getAllTeachers,
  errorMessage: "Não foi possível carregar os professores.",
  offline: {
    resource: "teachers",
    filter: matchesFilters,
    searchText: (t) => [t.nome, t.email ?? "", t.telefone, t.bi ?? "", t.username],
    compare: (a, b) => compareText(a.nome, b.nome, "pt"),
  },
});
