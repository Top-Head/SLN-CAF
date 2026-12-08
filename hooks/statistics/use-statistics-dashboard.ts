"use client";

import { useResourceList } from "@/hooks/resources/use-resource";
import { statisticsStore } from "@/stores/use-statistics.store";
import type { StatisticsQuery } from "@/services/statistics";

export function useStatisticsDashboard(params: StatisticsQuery = {}) {
  const list = useResourceList(statisticsStore, params);
  return { ...list, dashboard: list.items[0] ?? null };
}
