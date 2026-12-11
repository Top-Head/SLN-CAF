"use client";

import { createResourceStore } from "@/stores/create-resource-store";
import { getAdminDashboard, getLaunchStatus } from "@/services/admin-dashboard";
import type {
  AdminDashboard,
  AdminDashboardQuery,
  LaunchStatusPage,
  LaunchStatusQuery,
} from "@/services/admin-dashboard";

export const adminDashboardStore = createResourceStore<
  AdminDashboard,
  AdminDashboardQuery & { page?: number }
>({
  fetchPage: (params, accessToken) => getAdminDashboard(params, accessToken),
  errorMessage: "Não foi possível carregar o dashboard.",
});

export const launchStatusStore = createResourceStore<LaunchStatusPage, LaunchStatusQuery>({
  fetchPage: (params, accessToken) => getLaunchStatus(params, accessToken),
  errorMessage: "Não foi possível carregar o estado dos lançamentos.",
});
