"use client";

import type { ResourceName } from "./resources";

type OfflineEvents = {
  enqueued: void;
  synced: { pushed: number; resources: ResourceName[] };
  rejected: { resource: ResourceName; action: string; message: string };
  conflict: { resource: ResourceName; action: string; message: string };
};

type Handler<K extends keyof OfflineEvents> = (payload: OfflineEvents[K]) => void;

const handlers = new Map<keyof OfflineEvents, Set<(payload: never) => void>>();

export function on<K extends keyof OfflineEvents>(event: K, handler: Handler<K>) {
  let set = handlers.get(event);
  if (!set) {
    set = new Set();
    handlers.set(event, set);
  }
  set.add(handler as (payload: never) => void);
  return () => {
    set.delete(handler as (payload: never) => void);
  };
}

export function emit<K extends keyof OfflineEvents>(event: K, payload: OfflineEvents[K]) {
  handlers.get(event)?.forEach((handler) => {
    try {
      (handler as Handler<K>)(payload);
    } catch (error) {
      console.error(`[offline] handler de "${event}" falhou`, error);
    }
  });
}
