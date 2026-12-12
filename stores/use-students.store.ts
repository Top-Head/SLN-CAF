"use client";

import { getStudentById } from "@/services/students";
import type {
  PaginatedStudents,
  Student,
  StudentListParams,
  StudentsState,
} from "@/services/students";
import { createEntityListStore } from "@/stores/create-entity-list-store";
import {
  ensureEnrollmentIndex,
  needsEnrollmentIndex,
  studentOptionsStore,
} from "@/stores/use-student-options.store";

const entities = createEntityListStore<Student, StudentListParams>({
  resource: studentOptionsStore,
  fetchOne: getStudentById,
  errorMessage: "Não foi possível carregar os estudantes.",
});

let lastView: ReturnType<typeof entities.getState> | null = null;
let lastState: StudentsState | null = null;

function getState(): StudentsState {
  const view = entities.getState();
  if (view !== lastView || !lastState) {
    lastView = view;
    lastState = {
      students: view.items,
      count: view.count,
      page: view.page,
      search: view.search,
      next: view.next,
      previous: view.previous,
      listStatus: view.listStatus,
      listError: view.listError,
      selectedStudent: view.selected,
      detailStudentId: view.detailId,
      detailStatus: view.detailStatus,
      detailError: view.detailError,
    };
  }
  return lastState;
}

async function fetchStudents(params: StudentListParams = {}): Promise<PaginatedStudents | null> {
  const search = params.search?.trim() ?? "";
  if (needsEnrollmentIndex(params)) ensureEnrollmentIndex();
  return entities.fetchList({
    ...params,
    page: params.page ?? 1,
    search: search || undefined,
  });
}

export const studentsStore = {
  subscribe: entities.subscribe,
  getState,
  fetchStudents,
  fetchStudent: entities.fetchDetail,
  clearStudent: entities.clearDetail,
  reset: entities.reset,
};

export function useStudentsState(): StudentsState {
  entities.useView();
  return getState();
}
