"use client";

import { createResourceStore } from "@/stores/create-resource-store";
import { getStatisticsDashboard } from "@/services/statistics";
import type { StatisticsDashboard, StatisticsQuery } from "@/services/statistics";

type StatisticsParams = StatisticsQuery & { page?: number };

export const statisticsStore = createResourceStore<StatisticsDashboard, StatisticsParams>({
  fetchPage: (params, accessToken) => getStatisticsDashboard(params, accessToken),
  errorMessage: "Não foi possível carregar as estatísticas.",
});
