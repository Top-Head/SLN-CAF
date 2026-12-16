import { ApiError, fetchAllPages } from "../data";
import { getAllTeachers } from "../teachers/get-all-teachers";
import { getTeacherById } from "../teachers/get-teacher-by-id";
import type { Teacher } from "../teachers/type";
import type { AuthUser } from "./type";

export async function findTeacherForUser(
  user: AuthUser,
  accessToken?: string,
): Promise<Teacher | null> {
  if (user.id !== undefined) {
    try {
      return await getTeacherById(String(user.id), accessToken);
    } catch (error) {
      if (!(error instanceof ApiError && error.status === 404)) throw error;
    }
  }

  const userId = user.id !== undefined ? String(user.id) : null;
  const email = user.email?.trim().toLowerCase();
  const username = user.username?.trim().toLowerCase();
  if (!userId && !email && !username) return null;

  const teachers = await fetchAllPages((page) =>
    getAllTeachers({ page }, accessToken),
  );

  return (
    teachers.find(
      (t) =>
        (userId && t.user_id === userId) ||
        (email && t.email?.trim().toLowerCase() === email) ||
        (username && t.username.trim().toLowerCase() === username),
    ) ?? null
  );
}
