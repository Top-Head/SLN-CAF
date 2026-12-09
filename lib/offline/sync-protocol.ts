import { RESOURCE_NAMES, SYNC_ENTITIES, resourceForEntity, type ResourceName } from "./resources";

export type PushAction = "create" | "update" | "delete";

export type PushOperation = {
  operation_id: string;
  entity: string;
  action: PushAction;
  record_id: string;
  data?: Record<string, unknown>;
  client_updated_at: string | null;
};

export type OperationOutcome = "ok" | "conflict" | "error" | "retry";

export type OperationResult = {
  outcome: OperationOutcome;
  record: Record<string, unknown> | null;
  message: string | null;
};

export type PulledChanges = Map<ResourceName, { upserts: Record<string, unknown>[]; deletes: string[] }>;

const OK = new Set([
  "ok",
  "success",
  "succeeded",
  "applied",
  "created",
  "updated",
  "deleted",
  "duplicate",
  "duplicated",
  "already_processed",
  "already_applied",
  "processed",
  "skipped",
  "ignored",
  "noop",
  "synced",
  "accepted",
]);
const CONFLICT = new Set(["conflict", "conflicted", "stale", "outdated"]);
const ERROR = new Set(["error", "failed", "failure", "invalid", "rejected", "forbidden", "denied", "validation_error"]);
const NOT_FOUND = new Set(["not_found", "missing", "does_not_exist"]);

export const isObject = (value: unknown): value is Record<string, unknown> =>
  typeof value === "object" && value !== null && !Array.isArray(value);

function text(value: unknown): string | null {
  if (value == null || value === "") return null;
  if (typeof value === "string") return value;
  if (Array.isArray(value)) return value.map(text).filter(Boolean).join(" ") || null;
  if (isObject(value)) {
    return (
      Object.entries(value)
        .map(([key, item]) => {
          const inner = text(item);
          return inner ? (key === "detail" || key === "non_field_errors" ? inner : `${key}: ${inner}`) : null;
        })
        .filter(Boolean)
        .join(" · ") || null
    );
  }
  return String(value);
}

function pickRecord(item: Record<string, unknown>): Record<string, unknown> | null {
  for (const key of ["record", "server_record", "current", "object", "instance", "data"]) {
    const value = item[key];
    if (isObject(value) && typeof value.id === "string") return value;
  }
  return null;
}

function classify(item: Record<string, unknown>, action: PushAction): OperationOutcome {
  const raw = item.status ?? item.result ?? item.outcome ?? item.state;
  const status = typeof raw === "string" ? raw.trim().toLowerCase() : null;

  if (item.conflict === true || (status && CONFLICT.has(status))) return "conflict";
  if (status && NOT_FOUND.has(status)) return action === "delete" ? "ok" : "error";
  if (status && OK.has(status)) return "ok";
  if (status && ERROR.has(status)) return "error";
  if (typeof raw === "number") {
    if (raw === 409) return "conflict";
    if (raw === 404 && action === "delete") return "ok";
    if (raw >= 200 && raw < 300) return "ok";
    if (raw >= 500) return "retry";
    if (raw >= 400) return "error";
  }
  if (item.success === true || item.ok === true || item.applied === true) return "ok";
  if (item.success === false || item.ok === false || item.error || item.errors) return "error";
  return "retry";
}

export function parsePushResults(body: unknown, operations: PushOperation[]): Map<string, OperationResult> {
  const results = new Map<string, OperationResult>();
  const list = isObject(body) && Array.isArray(body.results) ? body.results : Array.isArray(body) ? body : [];
  const byId = new Map(operations.map((op) => [op.operation_id, op]));
  const indexed = list.every((item) => !isObject(item) || !item.operation_id) && list.length === operations.length;

  list.forEach((item, index) => {
    if (!isObject(item)) return;
    const op = indexed
      ? operations[index]
      : byId.get(String(item.operation_id ?? item.id ?? "")) ??
        operations.find((candidate) => candidate.record_id === item.record_id && !results.has(candidate.operation_id));
    if (!op) return;
    const outcome = classify(item, op.action);
    results.set(op.operation_id, {
      outcome,
      record: pickRecord(item),
      message:
        text(item.error ?? item.errors ?? item.detail ?? item.message ?? item.reason) ??
        (outcome === "conflict" ? "O servidor tem uma versão mais recente deste registo." : null),
    });
  });

  return results;
}

function resourceForKey(key: string): ResourceName | undefined {
  if ((SYNC_ENTITIES as readonly string[]).includes(key)) return resourceForEntity(key);
  if ((RESOURCE_NAMES as string[]).includes(key)) return key as ResourceName;
  return resourceForEntity(key.replace(/s$/, ""));
}

function isTombstone(row: Record<string, unknown>) {
  return Boolean(row.deleted_at) || row.deleted === true || row.is_deleted === true || row._deleted === true;
}

const UPSERT_KEYS = ["upserts", "created", "updated", "changed", "records", "items", "results", "data"];
const DELETE_KEYS = ["deleted", "deletes", "removed", "deleted_ids", "tombstones"];

export function parsePullChanges(changes: unknown): PulledChanges {
  const parsed: PulledChanges = new Map();
  if (!isObject(changes)) return parsed;

  for (const [key, value] of Object.entries(changes)) {
    const resource = resourceForKey(key);
    if (!resource) continue;
    const bucket = parsed.get(resource) ?? { upserts: [], deletes: [] };
    parsed.set(resource, bucket);

    const addRow = (row: unknown, forceDelete = false) => {
      if (typeof row === "string") {
        bucket.deletes.push(row);
        return;
      }
      if (!isObject(row) || typeof row.id !== "string") return;
      if (forceDelete || isTombstone(row)) bucket.deletes.push(row.id);
      else bucket.upserts.push(row);
    };

    if (Array.isArray(value)) {
      value.forEach((row) => addRow(row));
      continue;
    }
    if (!isObject(value)) continue;
    for (const name of UPSERT_KEYS) {
      const rows = value[name];
      if (Array.isArray(rows)) rows.forEach((row) => addRow(row));
    }
    for (const name of DELETE_KEYS) {
      const rows = value[name];
      if (Array.isArray(rows)) rows.forEach((row) => addRow(row, true));
    }
  }

  return parsed;
}

const DEVICE_KEY = "sln-caf:device-id";

export function deviceId(createId: () => string): string {
  try {
    const existing = localStorage.getItem(DEVICE_KEY);
    if (existing) return existing;
    const id = createId();
    localStorage.setItem(DEVICE_KEY, id);
    return id;
  } catch {
    return "browser";
  }
}
