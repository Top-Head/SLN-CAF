"use client";

import { useResourceAll } from "@/hooks/resources/use-resource";
import { studentOptionsStore } from "@/stores/use-student-options.store";

export function useStudentOptions(options?: { enabled?: boolean }) {
  return useResourceAll(studentOptionsStore, options);
}
