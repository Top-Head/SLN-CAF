"use client";

import { useSyncExternalStore } from "react";

import { syncEngine, type SyncStatus } from "@/lib/offline";

const SERVER_STATUS: SyncStatus = {
  online: true,
  syncing: false,
  pending: 0,
  failed: 0,
  lastSyncAt: null,
  lastError: null,
};

export function useSyncStatus(): SyncStatus {
  return useSyncExternalStore(
    syncEngine.subscribeStatus,
    syncEngine.getStatus,
    () => SERVER_STATUS,
  );
}
