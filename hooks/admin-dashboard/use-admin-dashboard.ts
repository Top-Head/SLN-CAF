"use client";

import { useResourceList } from "@/hooks/resources/use-resource";
import type { AdminDashboardQuery, LaunchStatusQuery } from "@/services/admin-dashboard";
import { adminDashboardStore, launchStatusStore } from "@/stores/use-admin-dashboard.store";

export function useAdminDashboard(params: AdminDashboardQuery = {}) {
  const list = useResourceList(adminDashboardStore, params);
  return { ...list, dashboard: list.items[0] ?? null };
}

export function useLaunchStatus(params: LaunchStatusQuery = {}) {
  const list = useResourceList(launchStatusStore, params);
  return { ...list, page: list.items[0] ?? null };
}
