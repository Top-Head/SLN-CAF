import { API, withQuery } from "../data";
import type { StatisticsQuery, StatisticsSubjects } from "./type";

export async function getStatisticsSubjects(
  params: StatisticsQuery = {},
  accessToken?: string,
): Promise<StatisticsSubjects> {
  const response = await API.get<StatisticsSubjects>(
    withQuery("/api/avaliacoes/statistics/subjects/", params),
    { accessToken, cache: "no-store" },
  );

  return response.data;
}
