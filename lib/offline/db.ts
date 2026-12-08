"use client";

import Dexie, { type Table } from "dexie";

import { RESOURCE_NAMES, type ResourceName } from "./resources";

/** Estado de sincronização de um registo local. */
export type RecordSyncStatus = "synced" | "pending" | "failed";

/** Campos de controlo guardados junto de cada registo replicado. */
export type LocalMeta = {
  _sync?: RecordSyncStatus;
  /** 1 = eliminado localmente, à espera de confirmação do servidor (tombstone). */
  _deleted?: 0 | 1;
  _error?: string | null;
  /** Data/hora (ISO) da última alteração local. */
  _localUpdatedAt?: string;
};

export type LocalRecord = { id: string } & LocalMeta & Record<string, unknown>;

export type SyncAction = "create" | "update" | "replace" | "delete";

export type SyncQueueStatus = "pending" | "processing" | "failed" | "synced";

/** Linha da outbox (`sync_queue`): uma operação por alteração feita offline. */
export type SyncQueueItem = {
  /** Ordem cronológica (autoincremento). */
  seq?: number;
  /** UUID da operação. */
  id: string;
  resource: ResourceName;
  action: SyncAction;
  /** ID do registo alvo (UUID gerado no cliente até o servidor confirmar). */
  entityId: string;
  payload?: Record<string, unknown>;
  createdAt: string;
  status: SyncQueueStatus;
  attempts: number;
  lastError?: string | null;
  /** Não tentar antes desta data (backoff exponencial). */
  nextAttemptAt?: number;
  syncedAt?: string;
};

export type SyncMeta = {
  resource: ResourceName;
  /** Última sincronização bem sucedida (ISO), enviada como `updated_since`. */
  last_sync_at: string | null;
  lastPullAt?: string;
  lastError?: string | null;
};

/** Mapeamento ID local → ID atribuído pelo servidor. */
export type IdMapping = { localId: string; serverId: string; resource: ResourceName };

/** Respostas GET de endpoints calculados (estatísticas, mini-pautas, …). */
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

/**
 * Cada utilizador tem a sua própria base local: trocar de sessão nunca mistura
 * dados nem envia operações pendentes de outra pessoa com o token errado.
 */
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
