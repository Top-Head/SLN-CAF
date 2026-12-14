"use client";

import Dexie, { type Table } from "dexie";

import { RESOURCE_NAMES, type ResourceName } from "./resources";

export type RecordSyncStatus = "synced" | "pending" | "failed";

export type LocalMeta = {
  _sync?: RecordSyncStatus;
  _deleted?: 0 | 1;
  _error?: string | null;
  _localUpdatedAt?: string;
};

export type LocalRecord = { id: string } & LocalMeta & Record<string, unknown>;

export type SyncAction = "create" | "update" | "replace" | "delete";

export type SyncQueueStatus = "pending" | "processing" | "failed" | "synced";

export type SyncQueueItem = {
  seq?: number;
  id: string;
  resource: ResourceName;
  action: SyncAction;
  entityId: string;
  payload?: Record<string, unknown>;
  createdAt: string;
  status: SyncQueueStatus;
  attempts: number;
  lastError?: string | null;
  nextAttemptAt?: number;
  syncedAt?: string;
};

export type SyncMeta = {
  resource: ResourceName;
  last_sync_at: string | null;
  lastPullAt?: string;
  lastError?: string | null;
  /**
   * Âmbito de visibilidade devolvido pelo pull (ex.: notas que o professor
   * pode ver). Quando muda, a entidade é descarregada de novo por inteiro.
   */
  scope?: string;
};

export type IdMapping = { localId: string; serverId: string; resource: ResourceName };

export type HttpCacheEntry = { key: string; data: unknown; storedAt: number };

export class OfflineDatabase extends Dexie {
  sync_queue!: Table<SyncQueueItem, number>;
  sync_meta!: Table<SyncMeta, ResourceName>;
  id_map!: Table<IdMapping, string>;
  http_cache!: Table<HttpCacheEntry, string>;

  constructor(name: string) {
    super(name);

    const resourceTables = Object.fromEntries(
      RESOURCE_NAMES.map((name) => [name, "id, _sync, _deleted"]),
    );

    this.version(1).stores({
      ...resourceTables,
      sync_queue: "++seq, &id, status, resource, entityId, [entityId+status]",
      sync_meta: "resource",
      id_map: "localId, serverId",
      http_cache: "key, storedAt",
    });
  }

  records(resource: ResourceName): Table<LocalRecord, string> {
    return this.table(resource);
  }
}

let current: { key: string; db: OfflineDatabase } | null = null;

export function openDatabaseFor(userKey: string | null): OfflineDatabase | null {
  if (typeof window === "undefined" || typeof indexedDB === "undefined") return null;
  if (!userKey) {
    if (current) {
      current.db.close();
      current = null;
    }
    return null;
  }
  if (current?.key === userKey) return current.db;

  current?.db.close();
  const db = new OfflineDatabase(`sln-caf:${userKey}`);
  current = { key: userKey, db };
  return db;
}

export function currentDatabase(): OfflineDatabase | null {
  return current?.db ?? null;
}
