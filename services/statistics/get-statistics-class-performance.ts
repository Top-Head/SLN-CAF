import { API, withQuery } from "../data";
import type { StatisticsClassPerformanceDashboard, StatisticsQuery } from "./type";

export async function getStatisticsClassPerformance(
  params: StatisticsQuery = {},
  accessToken?: string,
): Promise<StatisticsClassPerformanceDashboard> {
  const response = await API.get<StatisticsClassPerformanceDashboard>(
    withQuery("/api/avaliacoes/statistics/class_performance/", params),
    { accessToken, cache: "no-store" },
  );

  return response.data;
}
