"use client";

import { useSyncExternalStore } from "react";

import { getSystemSettings, type SystemSettings } from "@/services/settings";

import { applyTheme, DEFAULT_COLOR } from "./theme";

const STORAGE_KEY = "sln-caf.system-settings";

export const DEFAULT_LOGO = "/logo/colegio-arvore-da-felicidade.png";

export const DEFAULT_SYSTEM_SETTINGS: SystemSettings = {
  system_name: "SLN CAF",
  system_subtitle: "Lançamento de Notas",
  institution_name: "Colégio Árvore da Felicidade",
  acronym: "CAF",
  email: "",
  phone: "",
  address: "",
  primary_color: DEFAULT_COLOR,
  logo: "",
  active_school_year: null,
  active_trimester: null,
  inactivity_minutes: 30,
  min_password_length: 8,
  max_login_attempts: 5,
  push_notifications: true,
  reminder_days: 3,
};

type BrandState = { settings: SystemSettings; loaded: boolean };

let state: BrandState = { settings: DEFAULT_SYSTEM_SETTINGS, loaded: false };
let hydrated = false;
let loading: Promise<SystemSettings | null> | null = null;
let previewColor: string | null = null;
const listeners = new Set<() => void>();
const SERVER_STATE: BrandState = state;

function emit(next: BrandState) {
  state = next;
  listeners.forEach((listener) => listener());
}

function hydrate() {
  if (hydrated || typeof window === "undefined") return;
  hydrated = true;
  try {
    const cached = localStorage.getItem(STORAGE_KEY);
    if (cached) state = { settings: { ...DEFAULT_SYSTEM_SETTINGS, ...JSON.parse(cached) }, loaded: false };
  } catch {}
}

export function setBrand(settings: SystemSettings) {
  emit({ settings: { ...DEFAULT_SYSTEM_SETTINGS, ...settings }, loaded: true });
  applyTheme(previewColor ?? settings.primary_color);
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(settings));
  } catch {}
}

export function loadBrand() {
  hydrate();
  loading ??= getSystemSettings()
    .then((settings) => {
      setBrand(settings);
      return settings;
    })
    .catch(() => {
      applyTheme(previewColor ?? state.settings.primary_color);
      return null;
    })
    .finally(() => {
      loading = null;
    });
  return loading;
}

/** Pré-visualiza uma cor ainda não guardada; null volta à cor guardada. */
export function previewBrandColor(color: string | null) {
  previewColor = color;
  applyTheme(color ?? state.settings.primary_color);
}

export const brandStore = {
  subscribe(listener: () => void) {
    listeners.add(listener);
    return () => listeners.delete(listener);
  },
  getState() {
    hydrate();
    return state;
  },
};

export function useBrand() {
  return useSyncExternalStore(brandStore.subscribe, brandStore.getState, () => SERVER_STATE).settings;
}

export function logoSrc(settings: SystemSettings) {
  return settings.logo || DEFAULT_LOGO;
}
