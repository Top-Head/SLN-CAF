import { API, toPaginated, withQuery, type Paginated } from "../data";
import type { AdminDashboard, AdminDashboardQuery } from "./type";

export async function getAdminDashboard(
  params: AdminDashboardQuery = {},
  accessToken?: string,
): Promise<Paginated<AdminDashboard>> {
  const response = await API.get<AdminDashboard>(
    withQuery("/api/avaliacoes/admin-dashboard/", params),
    { accessToken, cache: "no-store" },
  );

  return toPaginated(response.data);
}
