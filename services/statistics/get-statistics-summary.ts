import { API, withQuery } from "../data";
import type { StatisticsQuery, StatisticsSummary } from "./type";

export async function getStatisticsSummary(
  params: StatisticsQuery = {},
  accessToken?: string,
): Promise<StatisticsSummary> {
  const response = await API.get<StatisticsSummary>(
    withQuery("/api/avaliacoes/statistics/summary/", params),
    { accessToken, cache: "no-store" },
  );

  return response.data;
}
