import { API, withQuery } from "../data";
import type { PaginatedTeachers, TeacherListParams } from "./type";

export async function getAllTeachers(
  params: TeacherListParams = {},
  accessToken?: string,
): Promise<PaginatedTeachers> {
  const response = await API.get<PaginatedTeachers>(
    withQuery("/api/auth/teachers/", params),
    { accessToken, cache: "no-store" },
  );

  return response.data;
}
