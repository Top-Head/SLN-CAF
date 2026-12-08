"use client";

import { useSyncExternalStore } from "react";

import { authStore } from "@/stores/use-auth.store";
import type {
  ResourceListParams,
  ResourceState,
  ResourceStatus,
  ResourceStore,
} from "@/stores/create-resource-store";

type DetailState<T> = {
  selected: T | null;
  detailId: string | null;
  detailStatus: ResourceStatus;
  detailError: string | null;
};

export type EntityListView<T> = {
  items: T[];
  count: number;
  page: number;
  search: string;
  next: string | null;
  previous: string | null;
  listStatus: ResourceStatus;
  listError: string | null;
} & DetailState<T>;

/**
 * Lista paginada + registo selecionado (estudantes, professores) sobre uma
 * store de recurso offline-first: a listagem, a pesquisa e o detalhe vêm da
 * base local; o servidor só é contactado se o registo não existir localmente.
 */
export function createEntityListStore<T extends { id: string }, P extends ResourceListParams>({
  resource,
  fetchOne,
  errorMessage,
}: {
  resource: ResourceStore<T, P>;
  fetchOne: (id: string, accessToken?: string) => Promise<T>;
  errorMessage: string;
}) {
  const initialDetail: DetailState<T> = {
    selected: null,
    detailId: null,
    detailStatus: "idle",
    detailError: null,
  };
  let detail = initialDetail;
  let detailRequestId = 0;
  const listeners = new Set<() => void>();

  let lastResource: ResourceState<T, P> | null = null;
  let lastDetail: DetailState<T> | null = null;
  let view: EntityListView<T> = toView(resource.getState(), detail);
  const serverView = toView(resource.getState(), initialDetail);

  function toView(state: ResourceState<T, P>, current: DetailState<T>): EntityListView<T> {
    const page = Number(state.params.page ?? 1);
    const pageSize = state.pageSize ?? 10;
    return {
      items: state.items,
      count: state.count,
      page,
      search: typeof state.params.search === "string" ? state.params.search : "",
      next: page * pageSize < state.count ? `?page=${page + 1}` : null,
      previous: page > 1 ? `?page=${page - 1}` : null,
      listStatus: state.paramsKey === null ? "idle" : state.listStatus,
      listError: state.listError,
      ...current,
    };
  }

  function getState() {
    const state = resource.getState();
    if (state !== lastResource || detail !== lastDetail) {
      lastResource = state;
      lastDetail = detail;
      view = toView(state, detail);
    }
    return view;
  }

  function notify() {
    listeners.forEach((listener) => listener());
  }

  function subscribe(listener: () => void) {
    listeners.add(listener);
    const unsubscribe = resource.subscribe(listener);
    return () => {
      listeners.delete(listener);
      unsubscribe();
    };
  }

  function setDetail(patch: Partial<DetailState<T>>) {
    detail = { ...detail, ...patch };
    notify();
  }

  async function fetchList(params: P) {
    return resource.fetchList(params);
  }

  async function fetchDetail(id: string, force = false): Promise<T | null> {
    if (!force && detail.selected?.id === id && detail.detailStatus === "success") {
      return detail.selected;
    }

    const requestId = ++detailRequestId;
    setDetail({ detailId: id, detailStatus: "loading", detailError: null });

    try {
      const local = await resource.getLocal(id);
      authStore.hydrate();
      const item =
        local ?? (await fetchOne(id, authStore.getState().accessToken ?? undefined));
      if (requestId !== detailRequestId) return null;
      setDetail({ selected: item, detailId: id, detailStatus: "success", detailError: null });
      return item;
    } catch (error) {
      if (requestId !== detailRequestId) return null;
      setDetail({
        selected: null,
        detailId: id,
        detailStatus: "error",
        detailError: error instanceof Error && error.message ? error.message : errorMessage,
      });
      return null;
    }
  }

  function clearDetail() {
    detailRequestId += 1;
    setDetail(initialDetail);
  }

  function reset() {
    detailRequestId += 1;
    detail = initialDetail;
    resource.reset();
    notify();
  }

  function useView() {
    return useSyncExternalStore(subscribe, getState, () => serverView);
  }

  return { subscribe, getState, fetchList, fetchDetail, clearDetail, reset, useView };
}
