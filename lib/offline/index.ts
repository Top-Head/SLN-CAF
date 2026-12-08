"use client";

import { installHttpCache } from "./http-cache";
import { syncEngine } from "./sync-engine";

export type { LocalMeta, LocalRecord, RecordSyncStatus, SyncQueueItem } from "./db";
export { on as onOfflineEvent } from "./events";
export { network } from "./network";
export { localCreate, localDelete, localGet, localUpdate } from "./repository";
export { OFFLINE_RESOURCES, type ResourceName } from "./resources";
export { getDb, newId } from "./session";
export { syncEngine, type SyncStatus } from "./sync-engine";

let booted = false;

/** Arranca a camada offline (idempotente; só no navegador). */
export function bootOffline() {
  if (booted || typeof window === "undefined") return;
  booted = true;
  installHttpCache();
  syncEngine.start();
}

if (typeof window !== "undefined") bootOffline();
