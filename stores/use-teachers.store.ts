"use client";

import { getTeacherById } from "@/services/teachers";
import type {
  PaginatedTeachers,
  Teacher,
  TeacherListParams,
  TeachersState,
} from "@/services/teachers";
import { createEntityListStore } from "@/stores/create-entity-list-store";
import { teacherOptionsStore } from "@/stores/use-teacher-options.store";

/**
 * Listagem e detalhe de professores, servidos pela tabela local `teachers`
 * (offline-first; ver `teacherOptionsStore`).
 */
const entities = createEntityListStore<Teacher, TeacherListParams>({
  resource: teacherOptionsStore,
  fetchOne: getTeacherById,
  errorMessage: "Não foi possível carregar os professores.",
});

let lastView: ReturnType<typeof entities.getState> | null = null;
let lastState: TeachersState | null = null;

function getState(): TeachersState {
  const view = entities.getState();
  if (view !== lastView || !lastState) {
    lastView = view;
    lastState = {
      teachers: view.items,
      count: view.count,
      page: view.page,
      next: view.next,
      previous: view.previous,
      listStatus: view.listStatus,
      listError: view.listError,
      selectedTeacher: view.selected,
      detailTeacherId: view.detailId,
      detailStatus: view.detailStatus,
      detailError: view.detailError,
    };
  }
  return lastState;
}

async function fetchTeachers(params: TeacherListParams = {}): Promise<PaginatedTeachers | null> {
  return entities.fetchList({ page: params.page ?? 1 });
}

export const teachersStore = {
  subscribe: entities.subscribe,
  getState,
  fetchTeachers,
  fetchTeacher: entities.fetchDetail,
  clearTeacher: entities.clearDetail,
  reset: entities.reset,
};

export function useTeachersState(): TeachersState {
  entities.useView();
  return getState();
}
