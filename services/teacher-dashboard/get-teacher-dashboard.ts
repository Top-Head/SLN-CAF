import { API, ApiError, toPaginated, withQuery } from "../data";
import type { PaginatedTeacherDashboard, TeacherPageParams } from "./type";

export async function getTeacherDashboard(
  params: TeacherPageParams = {},
  accessToken?: string,
): Promise<PaginatedTeacherDashboard> {
  const response = await API.get<unknown>(
    withQuery("/api/teacher/dashboard/", params),
    { accessToken, cache: "no-store" },
  );
  const data = response.data;

  if (
    data &&
    typeof data === "object" &&
    !Array.isArray(data) &&
    "detail" in data &&
    !("turmas" in data) &&
    !("results" in data)
  ) {
    throw new ApiError(String((data as { detail: unknown }).detail), 200, data);
  }

  return toPaginated(data);
}
