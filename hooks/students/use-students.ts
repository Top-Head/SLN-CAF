"use client";

import { useEffect } from "react";

import type { StudentListParams } from "@/services/students";
import { paramsKeyOf } from "@/stores/create-resource-store";
import { studentOptionsStore } from "@/stores/use-student-options.store";
import { studentsStore, useStudentsState } from "@/stores/use-students.store";

export type UseStudentsOptions = StudentListParams & {
  enabled?: boolean;
};

/** Lista paginada de estudantes; `page`, `search` e os filtros vão para a API (ou para o IndexedDB, offline). */
export function useStudents({ enabled = true, ...params }: UseStudentsOptions = {}) {
  const state = useStudentsState();
  const query: StudentListParams = {
    ...params,
    page: params.page ?? 1,
    search: params.search?.trim() || undefined,
  };
  const key = paramsKeyOf(query);
  const loadedKey = studentOptionsStore.useResourceState().paramsKey;

  useEffect(() => {
    if (!enabled || loadedKey === key) return;
    void studentsStore.fetchStudents(query);
    // `key` resume `query`.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [enabled, key, loadedKey]);

  return {
    ...state,
    fetchStudents: studentsStore.fetchStudents,
    refetch: () => studentsStore.fetchStudents(query),
    reset: studentsStore.reset,
  };
}

export type UseStudentOptions = {
  enabled?: boolean;
};

export function useStudent(
  id?: string | null,
  { enabled = true }: UseStudentOptions = {},
) {
  const state = useStudentsState();

  useEffect(() => {
    if (!enabled || !id) return;
    void studentsStore.fetchStudent(id);
  }, [enabled, id]);

  const isSelected = Boolean(id) && state.selectedStudent?.id === id;

  return {
    student: isSelected ? state.selectedStudent : null,
    status: isSelected ? state.detailStatus : "idle",
    error: isSelected ? state.detailError : null,
    fetchStudent: studentsStore.fetchStudent,
    refetch: () =>
      id ? studentsStore.fetchStudent(id, true) : Promise.resolve(null),
    clear: studentsStore.clearStudent,
  };
}
