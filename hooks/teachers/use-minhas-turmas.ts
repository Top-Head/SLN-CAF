"use client";

import { useResourceAll } from "@/hooks/resources/use-resource";
import { minhasTurmasStore } from "@/stores/use-minhas-turmas.store";

export function useMinhasTurmas(options?: { enabled?: boolean }) {
  return useResourceAll(minhasTurmasStore, options);
}
