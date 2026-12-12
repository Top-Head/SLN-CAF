import { API, withQuery } from "../data";
import type { PaginatedStudents, StudentListParams } from "./type";

export async function getAllStudents(
  params: StudentListParams = {},
  accessToken?: string,
): Promise<PaginatedStudents> {
  const response = await API.get<PaginatedStudents>(
    withQuery("/api/academico/students/", {
      ...params,
      search: params.search?.trim() || undefined,
    }),
    { accessToken, cache: "no-store" },
  );

  return response.data;
}
