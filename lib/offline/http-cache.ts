"use client";

import { setResponseCache } from "@/services/data";

import { isReplicatedPath } from "./resources";
import { getDb } from "./session";

/** Endpoints que nunca devem ser servidos a partir da cache. */
const NEVER_CACHE = [/^\/api\/auth\/(login|logout|refresh|register|password-reset|confirm-password)/];

const MAX_ENTRIES = 300;

/**
 * Endpoints calculados pelo servidor (estatísticas, mini-pautas, dashboard do
 * professor, resultados, …) não têm tabela local: guarda-se a última resposta
 * de cada GET e usa-se quando não há rede (network-first, cache como recurso).
 */
export function installHttpCache() {
  setResponseCache({
    shouldCache(path) {
      if (!getDb()) return false;
      if (isReplicatedPath(path)) return false;
      return !NEVER_CACHE.some((pattern) => pattern.test(path));
    },
    async read(path) {
      const entry = await getDb()?.http_cache.get(path);
      return entry ? { data: entry.data } : undefined;
    },
    async write(path, data) {
      const db = getDb();
      if (!db) return;
      await db.http_cache.put({ key: path, data, storedAt: Date.now() });
      const count = await db.http_cache.count();
      if (count > MAX_ENTRIES) {
        const oldest = await db.http_cache.orderBy("storedAt").limit(count - MAX_ENTRIES).primaryKeys();
        await db.http_cache.bulkDelete(oldest);
      }
    },
  });
}
