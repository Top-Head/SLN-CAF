"use client";

import { useSyncExternalStore } from "react";

/**
 * Grupos do menu lateral abertos/fechados, por perfil, guardados no
 * dispositivo. `undefined` = o utilizador ainda não mexeu (vale o padrão).
 */
type GroupState = Record<string, boolean>;

const listeners = new Set<() => void>();
const cache = new Map<string, GroupState>();
const EMPTY: GroupState = {};

const storageKey = (role: string) => `sln-nav-groups:${role}`;

function read(role: string): GroupState {
  if (cache.has(role)) return cache.get(role)!;
  let state: GroupState = EMPTY;
  try {
    const raw = window.localStorage.getItem(storageKey(role));
    if (raw) state = JSON.parse(raw) as GroupState;
  } catch {
    // Armazenamento indisponível (modo privado): fica só em memória.
  }
  cache.set(role, state);
  return state;
}

function write(role: string, state: GroupState) {
  cache.set(role, state);
  try {
    window.localStorage.setItem(storageKey(role), JSON.stringify(state));
  } catch {
    // Sem armazenamento: o estado dura até recarregar.
  }
  listeners.forEach((listener) => listener());
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

export const navGroups = {
  set(role: string, label: string, open: boolean) {
    const current = read(role);
    if (current[label] === open) return;
    write(role, { ...current, [label]: open });
  },
};

export function useNavGroups(role: string): GroupState {
  return useSyncExternalStore(subscribe, () => read(role), () => EMPTY);
}
