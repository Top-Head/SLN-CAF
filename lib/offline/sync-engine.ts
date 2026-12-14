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
  SYNC_PULL_PATH,
  SYNC_PUSH_PATH,
  detailPath,
  syncEntity,
  type ResourceName,
} from "./resources";
import { currentAccessToken, getDb, newId, sessionKey } from "./session";
import {
  deviceId,
  isObject,
  parsePullChanges,
  parsePushResults,
  type OperationResult,
  type PushOperation,
} from "./sync-protocol";

const CLOCK_SKEW_MS = 5 * 60_000;
const PULL_INTERVAL_MS = 5 * 60_000;
const TICK_MS = 30_000;
const STALE_AFTER_MS = 60_000;
const KEEP_SYNCED_MS = 3 * 24 * 60 * 60_000;
const MAX_BACKOFF_MS = 5 * 60_000;
const PUSH_BATCH_SIZE = 50;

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
let syncEndpoints = { push: true, pull: true };

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === "object" && value !== null && !Array.isArray(value);

function errorText(error: unknown) {
  return error instanceof Error && error.message ? error.message : "Erro desconhecido.";
}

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

    if (code === 0 || code === 401) {
      if (code === 0) network.reportFailure();
      await db.sync_queue.update(item.seq!, { status: "pending", lastError: message });
      return "stop";
    }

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

    await reject(db, item, message);
    return "rejected";
  }
}

async function applyConflict(db: OfflineDatabase, item: SyncQueueItem, result: OperationResult) {
  const table = db.records(item.resource);
  const server = result.record;
  const message = result.message ?? "O servidor tem uma versão mais recente deste registo.";

  await db.transaction("rw", table, db.sync_queue, async () => {
    await db.sync_queue.update(item.seq!, {
      status: "synced",
      syncedAt: new Date().toISOString(),
      lastError: `Conflito: ${message}`,
    });

    const later = await db.sync_queue
      .where("entityId")
      .equals(item.entityId)
      .filter((other) => other.seq !== item.seq && other.status !== "synced")
      .count();
    if (later > 0) return;

    if (server && (server.deleted_at || server.is_deleted === true)) {
      await table.delete(item.entityId);
      return;
    }
    if (server) {
      await table.put({ ...server, id: item.entityId, _sync: "synced", _deleted: 0, _error: null } as LocalRecord);
      return;
    }
    if (item.action === "create") {
      await table.update(item.entityId, { _sync: "synced", _error: null });
      return;
    }
    await table.update(item.entityId, { _sync: "synced", _error: null, _deleted: 0 });
  });

  emit("conflict", { resource: item.resource, action: item.action, message });
}

async function toOperation(db: OfflineDatabase, item: SyncQueueItem): Promise<PushOperation> {
  const record = await db.records(item.resource).get(item.entityId);
  const action = item.action === "replace" ? "update" : item.action;
  const operation: PushOperation = {
    operation_id: item.id,
    entity: syncEntity(item.resource)!,
    action,
    record_id: item.entityId,
    client_updated_at: record?._localUpdatedAt ?? item.createdAt,
  };
  if (action !== "delete") operation.data = { ...(item.payload ?? {}), id: item.entityId };
  return operation;
}

async function backoff(db: OfflineDatabase, items: SyncQueueItem[], message: string) {
  await db.transaction("rw", db.sync_queue, async () => {
    for (const item of items) {
      const attempts = item.attempts + 1;
      await db.sync_queue.update(item.seq!, {
        status: "pending",
        attempts,
        lastError: message,
        nextAttemptAt: Date.now() + Math.min(MAX_BACKOFF_MS, 5_000 * 2 ** attempts),
      });
    }
  });
}

type BatchOutcome = { ok: number; stop: boolean };

async function processBatch(db: OfflineDatabase, batch: SyncQueueItem[]): Promise<BatchOutcome> {
  const accessToken = currentAccessToken();
  if (!accessToken) return { ok: 0, stop: true };

  await db.sync_queue.bulkUpdate(batch.map((item) => ({ key: item.seq!, changes: { status: "processing" as const } })));
  const operations = await Promise.all(batch.map((item) => toOperation(db, item)));

  let body: unknown;
  try {
    body = (
      await API.post<unknown>(
        SYNC_PUSH_PATH,
        { device_id: deviceId(newId), operations },
        { accessToken, offlineCache: false },
      )
    ).data;
    network.reportSuccess();
  } catch (error) {
    const code = error instanceof ApiError ? error.status : 0;
    const message = errorText(error);

    if (code === 0 || code === 401) {
      if (code === 0) network.reportFailure();
      await db.sync_queue.bulkUpdate(
        batch.map((item) => ({ key: item.seq!, changes: { status: "pending" as const, lastError: message } })),
      );
      return { ok: 0, stop: true };
    }
    if (code === 404 || code === 405) {
      syncEndpoints = { ...syncEndpoints, push: false };
      await db.sync_queue.bulkUpdate(batch.map((item) => ({ key: item.seq!, changes: { status: "pending" as const } })));
      return { ok: 0, stop: false };
    }
    if (code >= 500 || code === 408 || code === 429) {
      await backoff(db, batch, message);
      return { ok: 0, stop: true };
    }
    if (batch.length > 1) {
      await db.sync_queue.bulkUpdate(batch.map((item) => ({ key: item.seq!, changes: { status: "pending" as const } })));
      let ok = 0;
      for (const item of batch) {
        const fresh = await db.sync_queue.get(item.seq!);
        if (!fresh || fresh.status !== "pending") continue;
        const single = await processBatch(db, [fresh]);
        ok += single.ok;
        if (single.stop) return { ok, stop: true };
      }
      return { ok, stop: false };
    }
    await reject(db, batch[0], message);
    return { ok: 0, stop: false };
  }

  const results = parsePushResults(body, operations);
  const unanswered: SyncQueueItem[] = [];
  let ok = 0;

  for (const item of batch) {
    const result = results.get(item.id);
    const current = await db.sync_queue.get(item.seq!);
    if (!current || current.status === "failed") continue;

    switch (result?.outcome) {
      case "ok":
        await applySuccess(db, item, result.record);
        ok += 1;
        break;
      case "conflict":
        await applyConflict(db, item, result);
        ok += 1;
        break;
      case "error":
        await reject(db, item, result.message ?? "Operação recusada pelo servidor.");
        break;
      default:
        unanswered.push(item);
    }
  }

  if (unanswered.length > 0) {
    await backoff(db, unanswered, "O servidor não confirmou esta operação.");
    return { ok, stop: true };
  }
  return { ok, stop: false };
}

async function nextBatch(db: OfflineDatabase): Promise<SyncQueueItem[]> {
  const pending = await db.sync_queue.where("status").equals("pending").sortBy("seq");
  const first = pending[0];
  if (!first || (first.nextAttemptAt && first.nextAttemptAt > Date.now())) return [];
  if (!syncEndpoints.push || !syncEntity(first.resource)) return [first];

  const batch: SyncQueueItem[] = [];
  for (const item of pending) {
    if (!syncEntity(item.resource)) break;
    if (item.nextAttemptAt && item.nextAttemptAt > Date.now()) break;
    batch.push(item);
    if (batch.length >= PUSH_BATCH_SIZE) break;
  }
  return batch;
}

async function pushQueue(db: OfflineDatabase): Promise<{ pushed: number; resources: Set<ResourceName> }> {
  const resources = new Set<ResourceName>();
  let pushed = 0;

  for (;;) {
    if (!network.isOnline() && network.isDefinitelyOffline()) break;

    const batch = await nextBatch(db);
    if (batch.length === 0) break;

    if (batch.length === 1 && (!syncEndpoints.push || !syncEntity(batch[0].resource))) {
      const outcome = await processItem(db, batch[0]);
      if (outcome === "stop") break;
      resources.add(batch[0].resource);
      if (outcome === "ok") pushed += 1;
      continue;
    }

    const { ok, stop } = await processBatch(db, batch);
    batch.forEach((item) => resources.add(item.resource));
    pushed += ok;
    if (stop) break;
  }

  const cutoff = new Date(Date.now() - KEEP_SYNCED_MS).toISOString();
  await db.sync_queue
    .where("status")
    .equals("synced")
    .filter((item) => (item.syncedAt ?? "") < cutoff)
    .delete();

  return { pushed, resources };
}

async function protectedIds(db: OfflineDatabase, resource: ResourceName, startedIso: string) {
  const table = db.records(resource);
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
  return (id: string) => busy.has(id) || touchedAfterStart.has(id);
}

async function pullDelta(db: OfflineDatabase, resources: ResourceName[], since: string): Promise<boolean> {
  const accessToken = currentAccessToken();
  if (!accessToken) return false;
  const startedIso = new Date().toISOString();
  const entities = resources.map((resource) => syncEntity(resource)!).join(",");

  try {
    const response = await API.get<unknown>(withQuery(SYNC_PULL_PATH, { since, entities }), {
      accessToken,
      cache: "no-store",
      offlineCache: false,
    });
    network.reportSuccess();
    const body = isObject(response.data) ? response.data : {};
    const serverTime = typeof body.server_time === "string" ? body.server_time : null;
    const changes = parsePullChanges(body.changes);

    // O que o utilizador pode ver mudou (ex.: passou a director de turma, ou
    // dados antigos de outros professores): o delta não traz os registos
    // antigos nem apaga os que deixaram de ser visíveis — descarrega tudo.
    const scopes = isObject(body.scopes) ? body.scopes : {};
    const metas = await db.sync_meta.bulkGet(resources);
    const rescoped = new Map<ResourceName, string>();
    resources.forEach((resource, index) => {
      const scope = scopes[syncEntity(resource)!];
      if (typeof scope === "string" && metas[index]?.scope !== scope) rescoped.set(resource, scope);
    });
    const incremental = resources.filter((resource) => !rescoped.has(resource));

    const tables = incremental.map((resource) => db.records(resource));
    await db.transaction("rw", [...tables, db.sync_queue, db.sync_meta], async () => {
      for (const resource of incremental) {
        const table = db.records(resource);
        const keep = await protectedIds(db, resource, startedIso);
        const bucket = changes.get(resource);

        if (bucket) {
          const toDelete = bucket.deletes.filter((id) => !keep(id));
          const upserts = bucket.upserts.filter((row) => !keep(row.id as string));
          const existing = await table.bulkGet(upserts.map((row) => row.id as string));
          await table.bulkPut(
            upserts.map((row, index) => ({
              ...(existing[index] ? stripMeta(existing[index]!) : {}),
              ...row,
              id: row.id as string,
              _sync: "synced",
              _deleted: 0,
              _error: null,
            })) as LocalRecord[],
          );
          await table.bulkDelete(toDelete);
        }

        const meta = await db.sync_meta.get(resource);
        await db.sync_meta.put({
          ...(meta ?? { resource }),
          resource,
          last_sync_at: serverTime ?? new Date(Date.now() - CLOCK_SKEW_MS).toISOString(),
          lastPullAt: new Date().toISOString(),
          lastError: null,
        });
      }
    });

    incremental.forEach((resource) => lastPullAt.set(resource, Date.now()));
    if (rescoped.size === 0) return true;
    const results = await Promise.all(
      [...rescoped].map(([resource, scope]) => pullSnapshot(db, resource, scope)),
    );
    return results.every(Boolean);
  } catch (error) {
    const code = error instanceof ApiError ? error.status : 0;
    if (code === 404 || code === 405) {
      syncEndpoints = { ...syncEndpoints, pull: false };
      const results = await Promise.all(resources.map((resource) => pullSnapshot(db, resource)));
      return results.every(Boolean);
    }
    if (code === 0) network.reportFailure();
    for (const resource of resources) {
      const meta = await db.sync_meta.get(resource);
      await db.sync_meta.put({ ...(meta ?? { resource, last_sync_at: null }), lastError: errorText(error) });
    }
    setStatus({ lastError: errorText(error) });
    return false;
  }
}

async function pullSnapshot(db: OfflineDatabase, resource: ResourceName, scope?: string): Promise<boolean> {
  const accessToken = currentAccessToken();
  if (!accessToken) return false;

  const meta = await db.sync_meta.get(resource);
  const startedAt = Date.now();
  const startedIso = new Date(startedAt).toISOString();

  try {
    const rows = await fetchAllPages(async (page) => {
      const response = await API.get<unknown>(
        withQuery(OFFLINE_RESOURCES[resource].path, { page }),
        { accessToken, cache: "no-store", offlineCache: false },
      );
      return toPaginated<Record<string, unknown>>(response.data);
    }, 200);
    network.reportSuccess();

    const table = db.records(resource);
    await db.transaction("rw", table, db.sync_queue, db.sync_meta, async () => {
      const keep = await protectedIds(db, resource, startedIso);

      const incoming = rows.filter((row) => typeof row.id === "string");
      const toPut: LocalRecord[] = [];
      const toDelete: string[] = [];

      for (const row of incoming) {
        const id = row.id as string;
        if (keep(id)) continue;
        if (row.deleted === true || row.is_deleted === true || row.deleted_at) {
          toDelete.push(id);
          continue;
        }
        toPut.push({ ...row, id, _sync: "synced", _deleted: 0, _error: null });
      }

      const seen = new Set(incoming.map((row) => row.id as string));
      const localIds = (await table.where("_sync").equals("synced").primaryKeys()) as string[];
      for (const id of localIds) if (!seen.has(id) && !keep(id)) toDelete.push(id);

      await table.bulkPut(toPut);
      await table.bulkDelete(toDelete);
      await db.sync_meta.put({
        resource,
        last_sync_at: new Date(startedAt - CLOCK_SKEW_MS).toISOString(),
        lastPullAt: new Date().toISOString(),
        lastError: null,
        // Sem âmbito novo, mantém o que já se sabia (o snapshot vem da mesma lista filtrada).
        scope: scope ?? meta?.scope,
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

async function pullMany(resources: ResourceName[]): Promise<boolean> {
  const db = getDb();
  if (!db || resources.length === 0) return Boolean(db);

  const waiting: Promise<boolean>[] = [];
  const todo: ResourceName[] = [];
  for (const resource of new Set(resources)) {
    const existing = pulls.get(resource);
    if (existing) waiting.push(existing);
    else todo.push(resource);
  }

  const metas = await db.sync_meta.bulkGet(todo);
  const groups = new Map<string, ResourceName[]>();
  const snapshots: ResourceName[] = [];
  todo.forEach((resource, index) => {
    const since = metas[index]?.last_sync_at;
    if (syncEndpoints.pull && syncEntity(resource) && since && metas[index]?.lastPullAt) {
      groups.set(since, [...(groups.get(since) ?? []), resource]);
    } else {
      snapshots.push(resource);
    }
  });

  for (const resource of snapshots) {
    const request = pullSnapshot(db, resource).finally(() => pulls.delete(resource));
    pulls.set(resource, request);
    waiting.push(request);
  }
  for (const [since, group] of groups) {
    const request = pullDelta(db, group, since).finally(() => group.forEach((resource) => pulls.delete(resource)));
    group.forEach((resource) => pulls.set(resource, request));
    waiting.push(request);
  }

  const results = await Promise.all(waiting);
  return results.every(Boolean);
}

function pull(resource: ResourceName): Promise<boolean> {
  return pullMany([resource]);
}

async function withSyncLock(task: () => Promise<void>) {
  const locks = typeof navigator !== "undefined" ? navigator.locks : undefined;
  if (!locks) return task();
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
      await pullMany([...toPull]);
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
  async requestPull(resource: ResourceName, { force = false }: { force?: boolean } = {}) {
    start();
    watchQueue();
    active.add(resource);
    const age = Date.now() - (lastPullAt.get(resource) ?? 0);
    if (!force && age < STALE_AFTER_MS) return true;
    return pull(resource);
  },
  async hasSynced(resource: ResourceName) {
    const db = getDb();
    if (!db) return false;
    return Boolean((await db.sync_meta.get(resource))?.lastPullAt);
  },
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
    await pullMany([...resources]);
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
