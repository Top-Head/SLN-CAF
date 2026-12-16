"use client";

import { isTeacherRole } from "@/services/auth";
import { useAuthState } from "@/stores/use-auth.store";

export function useCanModify() {
  const { user } = useAuthState();
  const teacher = isTeacherRole(user?.role);
  const userId = user?.id != null ? String(user.id) : null;

  return (item: { teacher_user_id?: string | null }) =>
    !teacher || !item.teacher_user_id || item.teacher_user_id === userId;
}
