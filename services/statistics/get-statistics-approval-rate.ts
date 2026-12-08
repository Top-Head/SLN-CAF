import { API, withQuery } from "../data";
import type { StatisticsApprovalRateDashboard, StatisticsQuery } from "./type";

export async function getStatisticsApprovalRate(
  params: StatisticsQuery = {},
  accessToken?: string,
): Promise<StatisticsApprovalRateDashboard> {
  const response = await API.get<StatisticsApprovalRateDashboard>(
    withQuery("/api/avaliacoes/statistics/approval_rate/", params),
    { accessToken, cache: "no-store" },
  );

  return response.data;
}
