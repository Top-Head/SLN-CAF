"use client";

import { liveQuery, type Subscription } from "dexie";

import { API, ApiError, fetchAllPages, toPaginated, withQuery } from "@/services/data";

import type { LocalRecord, OfflineDatabase, SyncQueueItem } from "./db";
import { emit, on } from "./events";
import { network } from "./network";
import { stripMeta } from "./repository";
import {
  OFFLINE_RESOURCES,
  RESOURCE_NAMES,
  detailPath,
  supportsDelta,
  type ResourceName,
} from "./resources";
import { currentAccessToken, getDb, sessionKey } from "./session";

/** Margem para diferenças de relógio entre cliente e servidor no `updated_since`. */
const CLOCK_SKEW_MS = 5 * 60_000;
/** Pull periódico dos recursos em uso. */
const PULL_INTERVAL_MS = 5 * 60_000;
/** Verificação periódica da fila / da ligação. */
const TICK_MS = 30_000;
/** Pull ao abrir um ecrã só se a última tiver mais de isto. */
const STALE_AFTER_MS = 60_000;
/** Operações sincronizadas ficam na fila (histórico) durante este tempo. */
const KEEP_SYNCED_MS = 3 * 24 * 60 * 60_000;
const MAX_BACKOFF_MS = 5 * 60_000;

export type SyncStatus = {
  online: boolean;
  syncing: boolean;
  pending: number;
  failed: number;
  lastSyncAt: string | null;
  lastError: string | null;
};

let status: SyncStatus = {
  online: true,
  syncing: false,
  pending: 0,
  failed: 0,
  lastSyncAt: null,
  lastError: null,
};
const statusListeners = new Set<() => void>();

function setStatus(patch: Partial<SyncStatus>) {
  status = { ...status, ...patch };
  statusListeners.forEach((listener) => listener());
}

const active = new Set<ResourceName>();
const pulls = new Map<ResourceName, Promise<boolean>>();
const lastPullAt = new Map<ResourceName, number>();
let started = false;
let running: Promise<void> | null = null;
let rerun = false;
let pushTimer: ReturnType<typeof setTimeout> | null = null;
let queueSubscription: Subscription | null = null;
let subscribedDb: OfflineDatabase | null = null;

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === "object" && value !== null && !Array.isArray(value);

function errorText(error: unknown) {
  return error instanceof Error && error.message ? error.message : "Erro desconhecido.";
}

/** Substitui (recursivamente) todas as ocorrências de `from` por `to`. */
function replaceId<T>(value: T, from: string, to: string): T {
  if (value === from) return to as T;
  if (Array.isArray(value)) return value.map((item) => replaceId(item, from, to)) as T;
  if (isRecord(value)) {
    return Object.fromEntries(
      Object.entries(value).map(([key, item]) => [key, replaceId(item, from, to)]),
    ) as T;
  }
  return value;
}

// ---------------------------------------------------------------------------
// Contadores da fila (para o indicador de estado)
// ---------------------------------------------------------------------------

function watchQueue() {
  const db = getDb();
  if (db === subscribedDb) return;
  queueSubscription?.unsubscribe();
  queueSubscription = null;
  subscribedDb = db;
  if (!db) {
    setStatus({ pending: 0, failed: 0, lastSyncAt: null });
    return;
  }

  queueSubscription = liveQuery(async () => {
    const [pending, processing, failed, metas] = await Promise.all([
      db.sync_queue.where("status").equals("pending").count(),
      db.sync_queue.where("status").equals("processing").count(),
      db.sync_queue.where("status").equals("failed").count(),
      db.sync_meta.toArray(),
    ]);
    const lastSyncAt =
      metas
        .map((meta) => meta.lastPullAt ?? null)
        .filter((value): value is string => Boolean(value))
        .sort()
        .at(-1) ?? null;
    return { pending: pending + processing, failed, lastSyncAt };
  }).subscribe({
    next: (counts) => setStatus(counts),
    error: (error) => console.error("[offline] contagem da fila falhou", error),
  });
}

// ---------------------------------------------------------------------------
// PUSH: envia a sync_queue por ordem cronológica
// ---------------------------------------------------------------------------

async function send(item: SyncQueueItem, accessToken: string): Promise<unknown> {
  const { path } = OFFLINE_RESOURCES[item.resource];
  const config = { accessToken, offlineCache: false };

  switch (item.action) {
    case "create":
      return (await API.post<unknown>(path, item.payload ?? {}, config)).data;
    case "update":
      return (await API.patch<unknown>(detailPath(item.resource, item.entityId), item.payload ?? {}, config)).data;
    case "replace":
      return (await API.put<unknown>(detailPath(item.resource, item.entityId), item.payload ?? {}, config)).data;
    case "delete":
      await API.delete<void>(detailPath(item.resource, item.entityId), config);
      return null;
  }
}

/**
 * O servidor ignora o UUID do cliente e atribui o seu: troca o ID local pelo
 * definitivo no registo, nas operações ainda por enviar e em registos locais
 * que o referenciam (ex.: uma nota de uma matrícula criada offline).
 */
async function remapId(db: OfflineDatabase, resource: ResourceName, localId: string, serverId: string) {
  const tables = [db.sync_queue, db.id_map, ...RESOURCE_NAMES.map((name) => db.records(name))];

  await db.transaction("rw", tables, async () => {
    await db.id_map.put({ localId, serverId, resource });

    const local = await db.records(resource).get(localId);
    if (local) {
      await db.records(resource).delete(localId);
      await db.records(resource).put({ ...local, id: serverId });
    }

    await db.sync_queue.where("entityId").equals(localId).modify((item) => {
      item.entityId = serverId;
    });
    await db.sync_queue
      .where("status")
      .anyOf("pending", "failed")
      .modify((item) => {
        if (item.payload) item.payload = replaceId(item.payload, localId, serverId);
      });

    for (const name of RESOURCE_NAMES) {
      await db
        .records(name)
        .where("_sync")
        .anyOf("pending", "failed")
        .modify((record) => {
          for (const [key, value] of Object.entries(record)) {
            if (key !== "id") record[key] = replaceId(value, localId, serverId);
          }
        });
    }
  });
}

async function applySuccess(db: OfflineDatabase, item: SyncQueueItem, result: unknown) {
  const table = db.records(item.resource);
  const server = isRecord(result) ? result : null;
  let id = item.entityId;

  if (item.action === "create" && typeof server?.id === "string" && server.id !== id) {
    await remapId(db, item.resource, id, server.id);
    id = server.id;
  }

  await db.transaction("rw", table, db.sync_queue, async () => {
    const stamp = new Date().toISOString();
    await db.sync_queue.update(item.seq!, { status: "synced", syncedAt: stamp, entityId: id, lastError: null });

    if (item.action === "delete") {
      await table.delete(id);
      return;
    }

    const later = await db.sync_queue
      .where("entityId")
      .equals(id)
      .filter((other) => other.seq !== item.seq && other.status !== "synced")
      .count();
    const local = await table.get(id);

    if (later > 0) {
      // Há mais alterações locais por enviar: o ecrã continua a mostrar a versão local.
      if (server) await table.put({ ...server, ...local, id } as LocalRecord);
      return;
    }

    await table.put({
      ...(server ?? stripMeta(local ?? { id })),
      id,
      _sync: "synced",
      _deleted: 0,
      _error: null,
      _localUpdatedAt: stamp,
    } as LocalRecord);
  });
}

async function reject(db: OfflineDatabase, item: SyncQueueItem, message: string) {
  const table = db.records(item.resource);

  await db.transaction("rw", table, db.sync_queue, async () => {
    await db.sync_queue.update(item.seq!, { status: "failed", lastError: message });
    await db.sync_queue
      .where("entityId")
      .equals(item.entityId)
      .filter((other) => other.status === "pending")
      .modify({ status: "failed", lastError: "Depende de uma alteração recusada pelo servidor." });
    await table.update(item.entityId, { _sync: "failed", _error: message, _deleted: 0 });
  });

  emit("rejected", { resource: item.resource, action: item.action, message });
}

type ItemOutcome = "ok" | "stop" | "rejected";

async function processItem(db: OfflineDatabase, item: SyncQueueItem): Promise<ItemOutcome> {
  const accessToken = currentAccessToken();
  if (!accessToken) return "stop";

  await db.sync_queue.update(item.seq!, { status: "processing" });

  try {
    const result = await send(item, accessToken);
    network.reportSuccess();
    await applySuccess(db, item, result);
    return "ok";
  } catch (error) {
    const code = error instanceof ApiError ? error.status : 0;
    const message = errorText(error);

    if (code === 404 && item.action === "delete") {
      await applySuccess(db, item, null);
      return "ok";
    }

    // Sem rede ou sessão expirada: fica tudo como estava e tenta-se mais tarde.
    if (code === 0 || code === 401) {
      if (code === 0) network.reportFailure();
      await db.sync_queue.update(item.seq!, { status: "pending", lastError: message });
      return "stop";
    }

    // Erro temporário do servidor: backoff exponencial.
    if (code >= 500 || code === 408 || code === 429) {
      const attempts = item.attempts + 1;
      await db.sync_queue.update(item.seq!, {
        status: "pending",
        attempts,
        lastError: message,
        nextAttemptAt: Date.now() + Math.min(MAX_BACKOFF_MS, 5_000 * 2 ** attempts),
      });
      return "stop";
    }

    // Erro de validação/permissão: repetir não resolve.
    await reject(db, item, message);
    return "rejected";
  }
}

async function pushQueue(db: OfflineDatabase): Promise<{ pushed: number; resources: Set<ResourceName> }> {
  const resources = new Set<ResourceName>();
  let pushed = 0;

  for (;;) {
    if (!network.isOnline() && network.isDefinitelyOffline()) break;

    const next = await db.sync_queue.where("status").equals("pending").sortBy("seq");
    const item = next[0];
    if (!item) break;
    if (item.nextAttemptAt && item.nextAttemptAt > Date.now()) break;

    const outcome = await processItem(db, item);
    if (outcome === "stop") break;
    resources.add(item.resource);
    if (outcome === "ok") pushed += 1;
  }

  // Histórico curto das operações já confirmadas.
  const cutoff = new Date(Date.now() - KEEP_SYNCED_MS).toISOString();
  await db.sync_queue
    .where("status")
    .equals("synced")
    .filter((item) => (item.syncedAt ?? "") < cutoff)
    .delete();

  return { pushed, resources };
}

// ---------------------------------------------------------------------------
// PULL: pede ao servidor o que mudou desde `last_sync_at`
// ---------------------------------------------------------------------------

async function pullResource(db: OfflineDatabase, resource: ResourceName): Promise<boolean> {
  const accessToken = currentAccessToken();
  if (!accessToken) return false;

  const meta = await db.sync_meta.get(resource);
  const delta = supportsDelta(resource) && Boolean(meta?.last_sync_at);
  const startedAt = Date.now();
  const startedIso = new Date(startedAt).toISOString();
  const filters = delta ? { updated_since: meta!.last_sync_at } : {};

  try {
    const rows = await fetchAllPages(async (page) => {
      const response = await API.get<unknown>(
        withQuery(OFFLINE_RESOURCES[resource].path, { ...filters, page }),
        { accessToken, cache: "no-store", offlineCache: false },
      );
      return toPaginated<Record<string, unknown>>(response.data);
    }, 200);
    network.reportSuccess();

    const table = db.records(resource);
    await db.transaction("rw", table, db.sync_queue, db.sync_meta, async () => {
      // Registos com alterações locais por enviar: a versão local ganha até ao push.
      const busy = new Set(
        (
          await db.sync_queue
            .where("status")
            .anyOf("pending", "processing", "failed")
            .filter((item) => item.resource === resource)
            .toArray()
        ).map((item) => item.entityId),
      );
      const touchedAfterStart = new Set(
        (await table.filter((record) => (record._localUpdatedAt ?? "") > startedIso).primaryKeys()) as string[],
      );
      const keep = (id: string) => busy.has(id) || touchedAfterStart.has(id);

      const incoming = rows.filter((row) => typeof row.id === "string");
      const toPut: LocalRecord[] = [];
      const toDelete: string[] = [];

      for (const row of incoming) {
        const id = row.id as string;
        if (keep(id)) continue;
        // Tombstones do servidor (pull incremental).
        if (row.deleted === true || row.is_deleted === true || row.deleted_at) {
          toDelete.push(id);
          continue;
        }
        toPut.push({ ...row, id, _sync: "synced", _deleted: 0, _error: null });
      }

      if (!delta) {
        // Snapshot completo: o que não veio foi apagado no servidor.
        const seen = new Set(incoming.map((row) => row.id as string));
        const localIds = (await table.where("_sync").equals("synced").primaryKeys()) as string[];
        for (const id of localIds) if (!seen.has(id) && !keep(id)) toDelete.push(id);
      }

      await table.bulkPut(toPut);
      await table.bulkDelete(toDelete);
      await db.sync_meta.put({
        resource,
        last_sync_at: new Date(startedAt - CLOCK_SKEW_MS).toISOString(),
        lastPullAt: new Date().toISOString(),
        lastError: null,
      });
    });

    lastPullAt.set(resource, Date.now());
    return true;
  } catch (error) {
    const code = error instanceof ApiError ? error.status : 0;
    if (code === 0) network.reportFailure();
    await db.sync_meta.put({
      ...(meta ?? { resource, last_sync_at: null }),
      lastError: errorText(error),
    });
    setStatus({ lastError: errorText(error) });
    return false;
  }
}

/** Pull de um recurso (com deduplicação de pedidos em curso). */
function pull(resource: ResourceName): Promise<boolean> {
  const db = getDb();
  if (!db) return Promise.resolve(false);
  const existing = pulls.get(resource);
  if (existing) return existing;

  const request = pullResource(db, resource).finally(() => pulls.delete(resource));
  pulls.set(resource, request);
  return request;
}

// ---------------------------------------------------------------------------
// Ronda de sincronização (push + pull), uma de cada vez e um separador de cada vez
// ---------------------------------------------------------------------------

async function withSyncLock(task: () => Promise<void>) {
  const locks = typeof navigator !== "undefined" ? navigator.locks : undefined;
  if (!locks) return task();
  // Só um separador sincroniza a mesma base de cada vez; os outros saltam a ronda.
  await locks.request(`sln-caf-sync:${sessionKey() ?? "anon"}`, { ifAvailable: true }, async (lock) => {
    if (lock) await task();
  });
}

async function round(pullAll: boolean) {
  const db = getDb();
  watchQueue();
  if (!db) return;

  setStatus({ syncing: true });
  try {
    await withSyncLock(async () => {
      const { pushed, resources } = await pushQueue(db);
      const toPull = new Set<ResourceName>(resources);
      if (pullAll) active.forEach((resource) => toPull.add(resource));
      await Promise.all([...toPull].map((resource) => pull(resource)));
      if (pushed > 0 || toPull.size > 0) {
        emit("synced", { pushed, resources: [...toPull] });
      }
    });
    setStatus({ lastError: null });
  } catch (error) {
    console.error("[offline] sincronização falhou", error);
    setStatus({ lastError: errorText(error) });
  } finally {
    setStatus({ syncing: false });
  }
}

function sync({ pullAll = false }: { pullAll?: boolean } = {}): Promise<void> {
  if (running) {
    rerun = rerun || pullAll || true;
    return running;
  }
  running = round(pullAll).finally(() => {
    running = null;
    if (rerun) {
      rerun = false;
      void sync();
    }
  });
  return running;
}

function schedulePush(delay = 300) {
  if (pushTimer) clearTimeout(pushTimer);
  pushTimer = setTimeout(() => {
    pushTimer = null;
    void sync();
  }, delay);
}

/** Recupera operações que ficaram "em curso" quando o separador fechou a meio. */
async function recoverInterrupted() {
  const db = getDb();
  if (!db) return;
  await db.sync_queue.where("status").equals("processing").modify({ status: "pending" });
}

function start() {
  if (started || typeof window === "undefined") return;
  started = true;
  setStatus({ online: network.isOnline() });

  network.subscribe((online) => {
    setStatus({ online });
    // Voltou a ligação: envia a fila e atualiza tudo o que está em uso.
    if (online) void sync({ pullAll: true });
  });
  on("enqueued", () => schedulePush());

  document.addEventListener("visibilitychange", () => {
    if (document.visibilityState !== "visible") return;
    const stale = [...active].some((resource) => Date.now() - (lastPullAt.get(resource) ?? 0) > STALE_AFTER_MS);
    if (stale) void sync({ pullAll: true });
  });

  let lastFullPull = Date.now();
  window.setInterval(() => {
    watchQueue();
    if (document.visibilityState === "hidden") return;
    const full = Date.now() - lastFullPull > PULL_INTERVAL_MS;
    // Também serve de verificação periódica da ligação quando estamos offline.
    if (full || status.pending > 0 || !network.isOnline()) {
      if (full) lastFullPull = Date.now();
      void sync({ pullAll: full || !network.isOnline() });
    }
  }, TICK_MS);

  void recoverInterrupted().then(() => sync());
}

export const syncEngine = {
  start,
  sync,
  schedulePush,
  /**
   * Marca o recurso como "em uso" e faz pull se os dados locais estiverem
   * desatualizados (ou se `force`). Resolve com `true` se o pull correu bem.
   */
  async requestPull(resource: ResourceName, { force = false }: { force?: boolean } = {}) {
    start();
    watchQueue();
    active.add(resource);
    const age = Date.now() - (lastPullAt.get(resource) ?? 0);
    if (!force && age < STALE_AFTER_MS) return true;
    return pull(resource);
  },
  /** O recurso já teve pelo menos um pull com sucesso nesta base local. */
  async hasSynced(resource: ResourceName) {
    const db = getDb();
    if (!db) return false;
    return Boolean((await db.sync_meta.get(resource))?.lastPullAt);
  },
  /** Volta a tentar as operações recusadas (ex.: depois de corrigir os dados). */
  async retryFailed() {
    const db = getDb();
    if (!db) return;
    const failed = await db.sync_queue.where("status").equals("failed").toArray();
    await db.transaction("rw", [db.sync_queue, ...RESOURCE_NAMES.map((name) => db.records(name))], async () => {
      for (const item of failed) {
        await db.sync_queue.update(item.seq!, { status: "pending", attempts: 0, nextAttemptAt: 0 });
        await db.records(item.resource).update(item.entityId, { _sync: "pending", _error: null });
      }
    });
    await sync();
  },
  /** Descarta as operações recusadas e repõe os dados do servidor. */
  async discardFailed() {
    const db = getDb();
    if (!db) return;
    const failed = await db.sync_queue.where("status").equals("failed").toArray();
    const resources = new Set<ResourceName>();
    await db.transaction("rw", [db.sync_queue, ...RESOURCE_NAMES.map((name) => db.records(name))], async () => {
      for (const item of failed) {
        resources.add(item.resource);
        const neverCreated = failed.some(
          (other) => other.entityId === item.entityId && other.action === "create",
        );
        if (neverCreated) await db.records(item.resource).delete(item.entityId);
        else await db.records(item.resource).update(item.entityId, { _sync: "synced", _error: null, _deleted: 0 });
      }
      await db.sync_queue.bulkDelete(failed.map((item) => item.seq!));
    });
    await Promise.all([...resources].map((resource) => pull(resource)));
  },
  async failedItems() {
    const db = getDb();
    if (!db) return [] as SyncQueueItem[];
    return db.sync_queue.where("status").equals("failed").sortBy("seq");
  },
  getStatus: () => status,
  subscribeStatus(listener: () => void) {
    statusListeners.add(listener);
    return () => {
      statusListeners.delete(listener);
    };
  },
};
