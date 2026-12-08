"use client";

import { useSyncExternalStore } from "react";

let open = false;
const listeners = new Set<() => void>();

function set(next: boolean) {
  if (next === open) return;
  open = next;
  listeners.forEach((listener) => listener());
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

export const mobileNav = {
  open: () => set(true),
  close: () => set(false),
  toggle: () => set(!open),
  set,
};

export function useMobileNavOpen() {
  return useSyncExternalStore(subscribe, () => open, () => false);
}

export const MOBILE_NAV_ID = "navegacao-principal";
