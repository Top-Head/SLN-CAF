"use client";

type Listener = (online: boolean) => void;

let online = typeof navigator === "undefined" ? true : navigator.onLine;
const listeners = new Set<Listener>();
let attached = false;

function set(next: boolean) {
  if (next === online) return;
  online = next;
  listeners.forEach((listener) => listener(online));
}

function attach() {
  if (attached || typeof window === "undefined") return;
  attached = true;
  online = navigator.onLine;
  window.addEventListener("online", () => set(true));
  window.addEventListener("offline", () => set(false));
}

export const network = {
  isOnline() {
    attach();
    return online;
  },
  /** O navegador diz que não há rede: nem vale a pena tentar. */
  isDefinitelyOffline() {
    return typeof navigator !== "undefined" && navigator.onLine === false;
  },
  reportSuccess() {
    set(true);
  },
  reportFailure() {
    set(false);
  },
  subscribe(listener: Listener) {
    attach();
    listeners.add(listener);
    return () => {
      listeners.delete(listener);
    };
  },
};
