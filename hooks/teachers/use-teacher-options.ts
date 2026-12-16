"use client";

import { useResourceAll } from "@/hooks/resources/use-resource";
import { teacherOptionsStore } from "@/stores/use-teacher-options.store";

export function useTeacherOptions(options?: { enabled?: boolean }) {
  return useResourceAll(teacherOptionsStore, options);
}
