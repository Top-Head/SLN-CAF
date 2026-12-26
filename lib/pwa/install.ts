"use client";

import { useSyncExternalStore } from "react";

type InstallOutcome = "accepted" | "dismissed";

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: InstallOutcome; platform: string }>;
}

export type InstallPlatform = "native" | "ios" | "macos-safari" | "unsupported";

export type InstallState = {
  ready: boolean;
  installed: boolean;
  platform: InstallPlatform;
  canPrompt: boolean;
  modalOpen: boolean;
};

const SEEN_KEY = "sln-caf:install-prompt-seen";

let deferred: BeforeInstallPromptEvent | null = null;
let state: InstallState = {
  ready: false,
  installed: false,
  platform: "unsupported",
  canPrompt: false,
  modalOpen: false,
};
const listeners = new Set<() => void>();

function update(patch: Partial<InstallState>) {
  state = { ...state, ...patch };
  listeners.forEach((listener) => listener());
}

function isStandalone() {
  return (
    window.matchMedia("(display-mode: standalone)").matches ||
    window.matchMedia("(display-mode: window-controls-overlay)").matches ||
    (navigator as Navigator & { standalone?: boolean }).standalone === true
  );
}

function detectPlatform(): InstallPlatform {
  const ua = navigator.userAgent;
  const ios = /iPad|iPhone|iPod/.test(ua) || (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);
  if (ios) return "ios";
  const safari = /Safari\//.test(ua) && !/Chrome|Chromium|CriOS|FxiOS|Edg|OPR|Firefox/.test(ua);
  if (safari && /Macintosh/.test(ua)) return "macos-safari";
  return "unsupported";
}

function hasSeen() {
  try {
    return localStorage.getItem(SEEN_KEY) !== null;
  } catch {
    return false;
  }
}

function markSeen() {
  try {
    localStorage.setItem(SEEN_KEY, new Date().toISOString());
  } catch {}
}

let started = false;

export function startInstallWatcher() {
  if (started || typeof window === "undefined") return;
  started = true;

  const installed = isStandalone();
  update({ installed, platform: detectPlatform() });

  window.addEventListener("beforeinstallprompt", (event) => {
    event.preventDefault();
    deferred = event as BeforeInstallPromptEvent;
    update({ platform: "native", canPrompt: true });
    maybeOpenFirstTime();
  });

  window.addEventListener("appinstalled", () => {
    deferred = null;
    markSeen();
    update({ installed: true, canPrompt: false, modalOpen: false });
  });

  window.setTimeout(() => {
    update({ ready: true });
    maybeOpenFirstTime();
  }, 1500);
}

function maybeOpenFirstTime() {
  if (document.body.classList.contains("driver-active")) return;
  if (!state.ready || state.installed || state.modalOpen || hasSeen()) return;
  if (state.platform === "unsupported" && !state.canPrompt) return;
  update({ modalOpen: true });
}

export const installApp = {
  openFirstTime: maybeOpenFirstTime,
  open() {
    if (!state.installed) update({ modalOpen: true });
  },
  close() {
    markSeen();
    update({ modalOpen: false });
  },
  async prompt(): Promise<InstallOutcome | "unavailable"> {
    if (!deferred) return "unavailable";
    const event = deferred;
    deferred = null;
    await event.prompt();
    const { outcome } = await event.userChoice;
    markSeen();
    update({ canPrompt: false, modalOpen: false, installed: outcome === "accepted" || state.installed });
    return outcome;
  },
};

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

const serverState: InstallState = { ...state };

export function useInstallState() {
  return useSyncExternalStore(subscribe, () => state, () => serverState);
}
