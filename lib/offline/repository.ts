"use client";

import type { LocalRecord, SyncAction, SyncQueueItem } from "./db";
import { emit } from "./events";
import type { ResourceName } from "./resources";
import { newId, requireDb } from "./session";

const META_KEYS = ["_sync", "_deleted", "_error", "_localUpdatedAt"] as const;

/** Remove os campos de controlo locais antes de enviar para o servidor. */
export function stripMeta<T extends Record<string, unknown>>(record: T): Record<string, unknown> {
  const copy: Record<string, unknown> = { ...record };
  for (const key of META_KEYS) delete copy[key];
  return copy;
}

function cleanPayload(payload: Record<string, unknown>) {
  const copy = stripMeta(payload);
  // `undefined` não sobrevive ao JSON; remove já para a fila ficar igual ao pedido.
  for (const [key, value] of Object.entries(copy)) {
    if (value === undefined) delete copy[key];
  }
  return copy;
}

const now = () => new Date().toISOString();

export async function localCreate<T>(
  resource: ResourceName,
  payload: Record<string, unknown>,
): Promise<T & LocalRecord> {
  const db = requireDb();
  const id = typeof payload.id === "string" && payload.id ? payload.id : newId();
  const body = { ...cleanPayload(payload), id };
  const record: LocalRecord = { ...body, id, _sync: "pending", _deleted: 0, _error: null, _localUpdatedAt: now() };

  await db.transaction("rw", db.records(resource), db.sync_queue, async () => {
    await db.records(resource).put(record);
    await db.sync_queue.add({
      id: newId(),
      resource,
      action: "create",
      entityId: id,
      payload: body,
      createdAt: now(),
      status: "pending",
      attempts: 0,
    });
  });

  emit("enqueued", undefined);
  return record as T & LocalRecord;
}

/** Última operação ainda não enviada para o registo (pode ser fundida). */
async function lastMergeable(resource: ResourceName, entityId: string) {
  const db = requireDb();
  const items = await db.sync_queue.where({ entityId, status: "pending" }).sortBy("seq");
  const last = items.at(-1);
  if (!last || last.resource !== resource) return undefined;
  // Só se for a última operação do registo (nenhuma em curso ou falhada depois dela).
  const later = await db.sync_queue
    .where("entityId")
    .equals(entityId)
    .filter((item) => (item.seq ?? 0) > (last.seq ?? 0))
    .count();
  return later === 0 ? last : undefined;
}

export async function localUpdate<T>(
  resource: ResourceName,
  id: string,
  patch: Record<string, unknown>,
  { replace = false }: { replace?: boolean } = {},
): Promise<T & LocalRecord> {
  const db = requireDb();
  const body = cleanPayload(patch);
  delete body.id;
  const action: SyncAction = replace ? "replace" : "update";
  let saved: LocalRecord | undefined;

  await db.transaction("rw", db.records(resource), db.sync_queue, async () => {
    const existing = await db.records(resource).get(id);
    saved = {
      ...(existing ?? { id }),
      ...body,
      id,
      _sync: "pending",
      _deleted: 0,
      _error: null,
      _localUpdatedAt: now(),
    };
    await db.records(resource).put(saved);

    const previous = await lastMergeable(resource, id);
    if (previous && previous.action !== "delete") {
      const merged: Partial<SyncQueueItem> = {
        payload: { ...(previous.payload ?? {}), ...body },
        createdAt: previous.createdAt,
      };
      // update + replace = replace (o PUT já leva o registo inteiro).
      if (previous.action === "update" && action === "replace") {
        merged.action = "replace";
        merged.payload = body;
      }
      await db.sync_queue.update(previous.seq!, merged);
      return;
    }

    await db.sync_queue.add({
      id: newId(),
      resource,
      action,
      entityId: id,
      payload: body,
      createdAt: now(),
      status: "pending",
      attempts: 0,
    });
  });

  emit("enqueued", undefined);
  return saved as T & LocalRecord;
}

/**
 * Elimina um registo. Se ainda nunca foi enviado ao servidor, desaparece da
 * fila e da base local sem pedido nenhum; caso contrário fica um tombstone
 * (`_deleted: 1`) até o servidor confirmar.
 */
export async function localDelete(resource: ResourceName, id: string): Promise<void> {
  const db = requireDb();

  await db.transaction("rw", db.records(resource), db.sync_queue, async () => {
    const queued = await db.sync_queue
      .where("entityId")
      .equals(id)
      .filter((item) => item.resource === resource && item.status !== "synced")
      .toArray();
    const unsentCreate = queued.find((item) => item.action === "create" && item.status === "pending");

    if (unsentCreate) {
      await db.sync_queue.bulkDelete(
        queued.filter((item) => item.status === "pending").map((item) => item.seq!),
      );
      await db.records(resource).delete(id);
      return;
    }

    // Edições ainda por enviar deixam de interessar.
    const unsentEdits = queued.filter(
      (item) => item.status === "pending" && (item.action === "update" || item.action === "replace"),
    );
    if (unsentEdits.length) await db.sync_queue.bulkDelete(unsentEdits.map((item) => item.seq!));

    await db.records(resource).update(id, {
      _deleted: 1,
      _sync: "pending",
      _error: null,
      _localUpdatedAt: now(),
    });
    await db.sync_queue.add({
      id: newId(),
      resource,
      action: "delete",
      entityId: id,
      createdAt: now(),
      status: "pending",
      attempts: 0,
    });
  });

  emit("enqueued", undefined);
}

export async function localGet<T>(resource: ResourceName, id: string): Promise<(T & LocalRecord) | undefined> {
  const db = requireDb();
  const record = await db.records(resource).get(id);
  if (record) return record as T & LocalRecord;
  // O registo pode ter sido criado offline e depois receber o ID do servidor.
  const mapping = await db.id_map.get(id);
  if (!mapping) return undefined;
  return (await db.records(resource).get(mapping.serverId)) as (T & LocalRecord) | undefined;
}
