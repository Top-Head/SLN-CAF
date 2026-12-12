"use client";

import { useEffect } from "react";

import type { TeacherListParams } from "@/services/teachers";
import { paramsKeyOf } from "@/stores/create-resource-store";
import { teacherOptionsStore } from "@/stores/use-teacher-options.store";
import { teachersStore, useTeachersState } from "@/stores/use-teachers.store";

export type UseTeachersOptions = TeacherListParams & {
  enabled?: boolean;
};

/** Lista paginada de professores; `page` e os filtros vão para a API (ou para o IndexedDB, offline). */
export function useTeachers({ enabled = true, ...params }: UseTeachersOptions = {}) {
  const state = useTeachersState();
  const query = { ...params, page: params.page ?? 1 };
  const key = paramsKeyOf(query);
  const loadedKey = teacherOptionsStore.useResourceState().paramsKey;

  useEffect(() => {
    if (!enabled || loadedKey === key) return;
    void teachersStore.fetchTeachers(query);
    // `key` resume `query`.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [enabled, key, loadedKey]);

  return {
    ...state,
    fetchTeachers: teachersStore.fetchTeachers,
    refetch: () => teachersStore.fetchTeachers(query),
    reset: teachersStore.reset,
  };
}

export type UseTeacherOptions = {
  enabled?: boolean;
};

export function useTeacher(id?: string | null, { enabled = true }: UseTeacherOptions = {}) {
  const state = useTeachersState();

  useEffect(() => {
    if (!enabled || !id) return;

    void teachersStore.fetchTeacher(id);
  }, [enabled, id]);

  const isSelected = Boolean(id) && state.selectedTeacher?.id === id;

  return {
    teacher: isSelected ? state.selectedTeacher : null,
    status: isSelected ? state.detailStatus : "idle",
    error: isSelected ? state.detailError : null,
    fetchTeacher: teachersStore.fetchTeacher,
    refetch: () => (id ? teachersStore.fetchTeacher(id, true) : Promise.resolve(null)),
    clear: teachersStore.clearTeacher,
  };
}
