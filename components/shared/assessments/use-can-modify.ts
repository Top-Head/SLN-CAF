"use client";

import { isTeacherRole } from "@/services/auth";
import { useAuthState } from "@/stores/use-auth.store";

/**
 * Um professor só altera as notas das disciplinas que lecciona. Como director
 * de turma também vê as dos colegas da sua turma, mas apenas para consulta.
 * A direcção altera todas. (A API aplica a mesma regra.)
 */
export function useCanModify() {
  const { user } = useAuthState();
  const teacher = isTeacherRole(user?.role);
  const userId = user?.id != null ? String(user.id) : null;

  return (item: { teacher_user_id?: string | null }) =>
    !teacher || !item.teacher_user_id || item.teacher_user_id === userId;
}
