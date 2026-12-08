import { API, toPaginated, withQuery } from "../data";
import type { PaginatedStatisticsDashboard, StatisticsQuery } from "./type";

export async function getStatisticsDashboard(
  params: StatisticsQuery = {},
  accessToken?: string,
): Promise<PaginatedStatisticsDashboard> {
  const response = await API.get<unknown>(
    withQuery("/api/avaliacoes/statistics/", params),
    { accessToken, cache: "no-store" },
  );

  return toPaginated(response.data);
}
