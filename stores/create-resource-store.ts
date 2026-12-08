"use client";

import { liveQuery, type Subscription } from "dexie";
import { useSyncExternalStore } from "react";

import {
  getDb,
  localCreate,
  localDelete,
  localGet,
  localUpdate,
  onOfflineEvent,
  syncEngine,
  type LocalRecord,
  type ResourceName,
} from "@/lib/offline";
import { matchesSearch } from "@/lib/utils/matches-search";
import { fetchAllPages, type Paginated } from "@/services/data";
import { authStore } from "@/stores/use-auth.store";

export type ResourceStatus = "idle" | "loading" | "success" | "error";

export type ResourceListParams = { page?: number } & Record<
  string,
  string | number | undefined
>;

export type ResourceState<T, P extends ResourceListParams> = {
  /** Página atual da listagem. */
  items: T[];
  count: number;
  /** Tamanho de página do servidor, inferido de uma página com `next`. */
  pageSize: number | null;
  params: P;
  /** Chave estável dos parâmetros pedidos (página + filtros). */
  paramsKey: string | null;
  listStatus: ResourceStatus;
  listError: string | null;
  /** Todos os registos (todas as páginas), para selects e mapas id → nome. */
  all: T[];
  allStatus: ResourceStatus;
  allError: string | null;
  /** Registos eliminados localmente, à espera de confirmação do servidor. */
  deleted: T[];
};

/**
 * Recurso replicado na base local (offline-first): leituras vêm do IndexedDB,
 * o servidor só atualiza a cópia local em segundo plano.
 */
type OfflineOptions<T, P extends ResourceListParams> = {
  resource: ResourceName;
  /** Filtro local equivalente aos filtros da API (por omissão: igualdade campo a campo). */
  filter?: (item: T, params: P) => boolean;
  /** Campos usados por `?search=` (por omissão: todos os campos de texto). */
  searchText?: (item: T) => string[];
  /** Ordem da listagem local. */
  compare?: (a: T, b: T) => number;
  /** Tamanho de página da listagem local. */
  pageSize?: number;
};

type ResourceStoreOptions<T, P extends ResourceListParams> = {
  fetchPage: (params: P, accessToken?: string) => Promise<Paginated<T>>;
  errorMessage: string;
  offline?: OfflineOptions<T, P>;
};

export function paramsKeyOf(params: ResourceListParams): string {
  return JSON.stringify(
    Object.entries(params)
      .filter(([, value]) => value !== undefined && value !== "")
      .sort(([a], [b]) => a.localeCompare(b)),
  );
}

function errorMessageOf(error: unknown, fallback: string) {
  return error instanceof Error && error.message ? error.message : fallback;
}

function accessToken() {
  authStore.hydrate();
  return authStore.getState().accessToken ?? undefined;
}

const LOCAL_PAGE_SIZE = 10;
const CONTROL_PARAMS = new Set(["page", "page_size", "search", "ordering"]);

/** Filtro local por omissão: `?campo=valor` ⇔ `item.campo == valor`. */
function defaultFilter<T>(item: T, params: ResourceListParams): boolean {
  const record = item as Record<string, unknown>;
  return Object.entries(params).every(([key, value]) => {
    if (CONTROL_PARAMS.has(key) || value === undefined || value === "") return true;
    const field = record[key];
    if (field === undefined) return true; // campo não replicado: não filtra
    return String(field) === String(value);
  });
}

function defaultSearchText<T>(item: T): string[] {
  return Object.values(item as Record<string, unknown>).filter(
    (value): value is string => typeof value === "string",
  );
}

/**
 * Cria uma store externa (useSyncExternalStore) para um recurso paginado da API.
 *
 * Com `offline`, a store é offline-first: lê da tabela local, faz pull em
 * segundo plano e expõe `create`/`update`/`replace`/`remove` otimistas que
 * gravam localmente e registam a operação na `sync_queue`.
 */
export function createResourceStore<T, P extends ResourceListParams>({
  fetchPage,
  errorMessage,
  offline,
}: ResourceStoreOptions<T, P>) {
  const initialState: ResourceState<T, P> = {
    items: [],
    count: 0,
    pageSize: null,
    params: {} as P,
    paramsKey: null,
    listStatus: "idle",
    listError: null,
    all: [],
    allStatus: "idle",
    allError: null,
    deleted: [],
  };

  let state = initialState;
  let listRequestId = 0;
  let allRequest: Promise<T[]> | null = null;
  const listeners = new Set<() => void>();

  function setState(patch: Partial<ResourceState<T, P>>) {
    state = { ...state, ...patch };
    listeners.forEach((listener) => listener());
  }

  function subscribe(listener: () => void) {
    listeners.add(listener);
    return () => {
      listeners.delete(listener);
    };
  }

  const getState = () => state;
  const getServerState = () => initialState;

  // -------------------------------------------------------------------------
  // Modo offline-first
  // -------------------------------------------------------------------------

  /** Última leitura da tabela local (`null` = ainda não lida). */
  let localRows: T[] | null = null;
  let liveSubscription: Subscription | null = null;
  let liveDb: unknown = null;
  let wantsAll = false;
  let synced = false;
  let pulling = false;
  let pullError: string | null = null;

  function localPage(params: P) {
    const rows = localRows ?? [];
    const filter = offline?.filter ?? defaultFilter;
    const search = typeof params.search === "string" ? params.search.trim() : "";
    const text = offline?.searchText ?? defaultSearchText;
    let matching = rows.filter(
      (item) => filter(item, params) && (!search || matchesSearch(search, ...text(item))),
    );
    if (offline?.compare) matching = [...matching].sort(offline.compare);
    const pageSize = offline?.pageSize ?? LOCAL_PAGE_SIZE;
    const page = Math.max(1, Number(params.page ?? 1));
    return {
      items: matching.slice((page - 1) * pageSize, page * pageSize),
      count: matching.length,
      pageSize,
    };
  }

  /** Estado visível a partir da cópia local + estado do último pull. */
  function render() {
    if (localRows === null) return;
    const empty = localRows.length === 0;
    // Sem dados locais e ainda sem pull concluído: continua a carregar ou falhou.
    const status: ResourceStatus =
      empty && !synced ? (pulling ? "loading" : pullError ? "error" : "loading") : "success";
    const error = status === "error" ? pullError : null;

    const patch: Partial<ResourceState<T, P>> = {};
    if (wantsAll) Object.assign(patch, { all: localRows, allStatus: status, allError: error });
    if (state.paramsKey !== null) {
      const page = localPage(state.params);
      Object.assign(patch, {
        items: page.items,
        count: page.count,
        pageSize: page.pageSize,
        listStatus: status,
        listError: error,
      });
    }
    setState(patch);
  }

  function ensureLive(): boolean {
    if (!offline) return false;
    const db = getDb();
    if (!db) return false;
    if (liveSubscription && liveDb === db) return true;

    liveSubscription?.unsubscribe();
    liveDb = db;
    localRows = null;
    liveSubscription = liveQuery(() => db.records(offline.resource).toArray()).subscribe({
      next: (rows: LocalRecord[]) => {
        localRows = rows.filter((row) => row._deleted !== 1) as unknown as T[];
        const deleted = rows.filter((row) => row._deleted === 1) as unknown as T[];
        if (deleted.length || state.deleted.length) setState({ deleted });
        render();
      },
      error: (error: unknown) => {
        console.error(`[offline] leitura de ${offline.resource} falhou`, error);
      },
    });
    void syncEngine.hasSynced(offline.resource).then((value) => {
      synced = synced || value;
      render();
    });
    return true;
  }

  async function pullInBackground(force = false) {
    if (!offline) return;
    pulling = true;
    render();
    const ok = await syncEngine.requestPull(offline.resource, { force });
    pulling = false;
    if (ok) {
      synced = true;
      pullError = null;
    } else {
      pullError = (await getDb()?.sync_meta.get(offline.resource))?.lastError ?? errorMessage;
    }
    render();
  }

  // -------------------------------------------------------------------------
  // Leituras
  // -------------------------------------------------------------------------

  async function fetchList(params: P = {} as P): Promise<Paginated<T> | null> {
    const normalized = { ...params, page: params.page ?? 1 } as P;

    if (ensureLive()) {
      setState({ params: normalized, paramsKey: paramsKeyOf(normalized) });
      render();
      if (localRows === null) setState({ listStatus: "loading", listError: null });
      void pullInBackground();
      const page = localPage(normalized);
      return { count: page.count, next: null, previous: null, results: page.items };
    }

    const requestId = ++listRequestId;

    setState({
      params: normalized,
      paramsKey: paramsKeyOf(normalized),
      listStatus: "loading",
      listError: null,
    });

    try {
      const result = await fetchPage(normalized, accessToken());
      if (requestId !== listRequestId) return null;

      if (!result || !Array.isArray(result.results)) {
        setState({ listStatus: "error", listError: errorMessage });
        return null;
      }

      setState({
        items: result.results,
        count: result.count,
        pageSize: result.next ? result.results.length : state.pageSize,
        listStatus: "success",
        listError: null,
      });
      return result;
    } catch (error) {
      if (requestId !== listRequestId) return null;

      setState({
        listStatus: "error",
        listError: errorMessageOf(error, errorMessage),
      });
      return null;
    }
  }

  function fetchAll(force = false): Promise<T[]> {
    if (ensureLive()) {
      wantsAll = true;
      if (localRows === null && state.allStatus === "idle") setState({ allStatus: "loading" });
      render();
      void pullInBackground(force);
      return Promise.resolve(localRows ?? []);
    }

    if (!force && state.allStatus === "success") {
      return Promise.resolve(state.all);
    }
    if (!force && allRequest) return allRequest;

    setState({ allStatus: "loading", allError: null });

    const request = fetchAllPages(async (page) => {
      const result = await fetchPage({ page } as P, accessToken());
      if (!result || !Array.isArray(result.results)) {
        throw new Error(errorMessage);
      }
      return result;
    })
      .then((all) => {
        if (allRequest === request) {
          setState({ all, allStatus: "success", allError: null });
        }
        return all;
      })
      .catch((error: unknown) => {
        if (allRequest === request) {
          setState({
            allStatus: "error",
            allError: errorMessageOf(error, errorMessage),
          });
        }
        return [] as T[];
      })
      .finally(() => {
        if (allRequest === request) allRequest = null;
      });

    allRequest = request;
    return request;
  }

  /**
   * Depois de uma mutação ou para refrescar: num recurso offline sincroniza em
   * segundo plano (a cópia local já está atualizada); nos outros recarrega da API.
   */
  async function invalidate() {
    if (ensureLive()) {
      // Envia a fila (que no fim faz pull do que mudou) e refresca se estiver velho.
      void syncEngine.sync();
      await pullInBackground();
      return;
    }

    allRequest = null;
    const hadAll = state.allStatus !== "idle";
    setState({ allStatus: "idle", allError: null });

    await Promise.all([
      state.paramsKey !== null ? fetchList(state.params) : null,
      hadAll ? fetchAll(true) : null,
    ]);
  }

  function reset() {
    listRequestId += 1;
    allRequest = null;
    liveSubscription?.unsubscribe();
    liveSubscription = null;
    liveDb = null;
    localRows = null;
    wantsAll = false;
    synced = false;
    pullError = null;
    state = initialState;
    listeners.forEach((listener) => listener());
  }

  // -------------------------------------------------------------------------
  // Mutações otimistas (só recursos offline)
  // -------------------------------------------------------------------------

  function requireOffline(): ResourceName {
    if (!offline) throw new Error("Este recurso não suporta alterações offline.");
    ensureLive();
    return offline.resource;
  }

  /** Cria localmente (UUID do cliente) e enfileira o POST. */
  function create(payload: object): Promise<T & LocalRecord> {
    return localCreate<T>(requireOffline(), payload as Record<string, unknown>);
  }

  /** Edita localmente e enfileira o PATCH. */
  function update(id: string, patch: object): Promise<T & LocalRecord> {
    return localUpdate<T>(requireOffline(), id, patch as Record<string, unknown>);
  }

  /** Substitui localmente e enfileira o PUT. */
  function replace(id: string, payload: object): Promise<T & LocalRecord> {
    return localUpdate<T>(requireOffline(), id, payload as Record<string, unknown>, {
      replace: true,
    });
  }

  /** Elimina localmente e enfileira o DELETE. */
  function remove(id: string): Promise<void> {
    return localDelete(requireOffline(), id);
  }

  /** Registo da cópia local (inclui alterações ainda não sincronizadas). */
  async function getLocal(id: string): Promise<T | undefined> {
    if (!offline || !getDb()) return undefined;
    return localGet<T>(offline.resource, id);
  }

  function useResourceState() {
    return useSyncExternalStore(subscribe, getState, getServerState);
  }

  if (typeof window !== "undefined") {
    // Os dados dependem de quem tem sessão (ex.: turmas do professor):
    // descarta a cache ao terminar sessão ou ao mudar de utilizador.
    let sessionKey: string | null | undefined;
    authStore.subscribe(() => {
      const auth = authStore.getState();
      if (!auth.hydrated) return;
      const next = auth.accessToken ? String(auth.user?.id ?? auth.user?.email ?? "") : null;
      if (sessionKey !== undefined && next !== sessionKey && state !== initialState) {
        reset();
      }
      sessionKey = next;
    });

    // Endpoints calculados pelo servidor (mini-pautas, estatísticas, …) mudam
    // quando as alterações offline chegam ao servidor: recarrega-os.
    if (!offline) {
      onOfflineEvent("synced", ({ pushed }) => {
        if (pushed > 0 && state !== initialState) void invalidate();
      });
    }
  }

  return {
    subscribe,
    getState,
    fetchList,
    fetchAll,
    invalidate,
    reset,
    useResourceState,
    /** `true` se o recurso é replicado localmente (offline-first). */
    isOffline: Boolean(offline),
    create,
    update,
    replace,
    remove,
    getLocal,
  };
}

export type ResourceStore<
  T,
  P extends ResourceListParams = ResourceListParams,
> = ReturnType<typeof createResourceStore<T, P>>;
