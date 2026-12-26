"use client";

import { useSyncExternalStore } from "react";

import {
  changePassword as changePasswordRequest,
  enrichTeacherUser,
  login as loginRequest,
  logout as logoutRequest,
  refresh as refreshRequest,
} from "@/services/auth";
import { forgetPushOnServer } from "@/lib/pwa/push";
import { isTokenExpired } from "@/services/auth/jwt";
import { ApiError, setAccessTokenRefresher } from "@/services/data";
import type {
  AuthState,
  ChangePasswordPayload,
  AuthUser,
  LoginPayload,
  RefreshResult,
  SessionEnd,
} from "@/services/auth";

const STORAGE_KEY = "sln-caf.auth";

type StorageKind = "local" | "session";

let storageKind: StorageKind = "local";

const INITIAL_STATE: AuthState = {
  user: null,
  accessToken: null,
  refreshToken: null,
  status: "unauthenticated",
  hydrated: false,
  endedBy: null,
};

type PersistedSession = Pick<
  AuthState,
  "user" | "accessToken" | "refreshToken"
>;

let state = INITIAL_STATE;
let storageListenerAttached = false;

const listeners = new Set<() => void>();

function notify() {
  listeners.forEach((listener) => listener());
}

function isAuthUser(value: unknown): value is AuthUser {
  return (
    typeof value === "object" &&
    value !== null &&
    typeof (value as AuthUser).email === "string"
  );
}

function readPersistedSession(): PersistedSession | null {
  if (typeof window === "undefined") return null;

  try {
    const localValue = window.localStorage.getItem(STORAGE_KEY);
    const sessionValue = window.sessionStorage.getItem(STORAGE_KEY);
    const raw = localValue ?? sessionValue;

    if (!raw) return null;

    storageKind = localValue ? "local" : "session";

    const parsed = JSON.parse(raw) as Record<string, unknown>;

    return {
      user: isAuthUser(parsed.user) ? parsed.user : null,
      accessToken:
        typeof parsed.accessToken === "string" ? parsed.accessToken : null,
      refreshToken:
        typeof parsed.refreshToken === "string" ? parsed.refreshToken : null,
    };
  } catch {
    window.localStorage.removeItem(STORAGE_KEY);
    window.sessionStorage.removeItem(STORAGE_KEY);
    return null;
  }
}

function currentStorage() {
  return storageKind === "local" ? window.localStorage : window.sessionStorage;
}

function persist() {
  if (typeof window === "undefined") return;

  if (!state.accessToken) {
    window.localStorage.removeItem(STORAGE_KEY);
    window.sessionStorage.removeItem(STORAGE_KEY);
    return;
  }

  const storage = currentStorage();
  const other = storageKind === "local" ? window.sessionStorage : window.localStorage;
  other.removeItem(STORAGE_KEY);

  storage.setItem(
    STORAGE_KEY,
    JSON.stringify({
      user: state.user,
      accessToken: state.accessToken,
      refreshToken: state.refreshToken,
    } satisfies PersistedSession),
  );
}

function setState(patch: Partial<AuthState>) {
  state = { ...state, ...patch };
  persist();
  notify();
}

function clearSession(endedBy: SessionEnd = "expired") {
  storageKind = "local";

  setState({
    user: null,
    accessToken: null,
    refreshToken: null,
    status: "unauthenticated",
    hydrated: true,
    endedBy,
  });
}

function applyPersistedSession() {
  const session = readPersistedSession();

  // Só lê: gravar aqui faria os separadores responderem uns aos outros sem parar.
  state = {
    ...state,
    user: session?.user ?? null,
    accessToken: session?.accessToken ?? null,
    refreshToken: session?.refreshToken ?? null,
    status: session?.accessToken ? "authenticated" : "unauthenticated",
    hydrated: true,
    endedBy: null,
  };
  notify();
}

let userEnrichment: Promise<void> | null = null;
let refreshPromise: Promise<RefreshResult> | null = null;

async function enrichPersistedUser() {
  if (userEnrichment) return userEnrichment;

  const { user, accessToken } = state;

  if (!user || user.name || !accessToken) return;

  userEnrichment = (async () => {
    const enriched = await enrichTeacherUser(user, accessToken);

    if (enriched.name && state.accessToken === accessToken) {
      setState({ user: enriched });
    }
  })().finally(() => {
    userEnrichment = null;
  });

  return userEnrichment;
}

function handleStorageChange(event: StorageEvent) {
  if (event.key !== null && event.key !== STORAGE_KEY) return;
  applyPersistedSession();
  void enrichPersistedUser();
}

function hydrate() {
  if (typeof window === "undefined" || state.hydrated) return;

  if (!storageListenerAttached) {
    window.addEventListener("storage", handleStorageChange);
    storageListenerAttached = true;
  }

  applyPersistedSession();
  void enrichPersistedUser();
}

async function login(payload: LoginPayload) {
  const session = await loginRequest(payload);

  storageKind = payload.remember === false ? "session" : "local";

  setState({
    user: session.user,
    accessToken: session.access,
    refreshToken: session.refresh,
    status: "authenticated",
    hydrated: true,
    endedBy: null,
  });

  return session;
}

async function logout() {
  const refreshToken = state.refreshToken;

  try {
    if (state.accessToken) await forgetPushOnServer(state.accessToken);
    if (refreshToken) await logoutRequest(refreshToken);
  } finally {
    clearSession("logout");
  }
}

function adoptStoredTokens() {
  try {
    const raw = currentStorage().getItem(STORAGE_KEY);
    if (!raw) return;
    const stored = JSON.parse(raw) as Partial<PersistedSession>;
    if (!stored.accessToken || !stored.refreshToken) return;
    if (stored.refreshToken === state.refreshToken) return;
    if (String(stored.user?.id) !== String(state.user?.id)) return;
    setState({ accessToken: stored.accessToken, refreshToken: stored.refreshToken });
  } catch {}
}

// O servidor revoga todas as sessões se o mesmo refresh token for usado duas vezes,
// por isso só um separador de cada vez pode renovar.
function withRefreshLock<T>(run: () => Promise<T>): Promise<T> {
  if (!navigator.locks) return run();
  return navigator.locks.request("sln-caf.refresh", run) as Promise<T>;
}

async function refresh(): Promise<RefreshResult> {
  if (refreshPromise) return refreshPromise;

  const staleToken = state.accessToken;

  refreshPromise = withRefreshLock(async () => {
    hydrate();
    adoptStoredTokens();

    // Outro separador renovou enquanto este esperava pela vez.
    const { accessToken, refreshToken: currentRefresh } = state;
    if (accessToken && currentRefresh && accessToken !== staleToken && !isTokenExpired(accessToken)) {
      return { access: accessToken, refresh: currentRefresh };
    }

    const refreshToken = state.refreshToken;

    if (!refreshToken) {
      clearSession();
      throw new ApiError("Sessão expirada.", 401);
    }

    try {
      const result = await refreshRequest(refreshToken);

      setState({
        accessToken: result.access,
        refreshToken: result.refresh,
        status: "authenticated",
        hydrated: true,
      });

      return result;
    } catch (error) {
      if (
        error instanceof ApiError &&
        [400, 401, 403].includes(error.status)
      ) {
        clearSession();
      }

      throw error;
    }
  }).finally(() => {
    refreshPromise = null;
  });

  return refreshPromise;
}

/** Confirma no servidor uma sessão cujo token já expirou; se foi recusada, termina-a. */
async function verifySession() {
  if (state.status !== "authenticated" || !navigator.onLine) return;
  if (state.accessToken && !isTokenExpired(state.accessToken)) return;
  await refresh().catch(() => undefined);
}

async function changePassword(payload: ChangePasswordPayload) {
  hydrate();
  const accessToken = state.accessToken;
  if (!accessToken) throw new ApiError("Sessão expirada. Inicie sessão novamente.", 401);

  const result = await changePasswordRequest(payload, accessToken);
  setState({ accessToken: result.access, refreshToken: result.refresh, status: "authenticated" });
}

function updateUser(patch: Partial<AuthUser>) {
  if (!state.user) return;
  setState({ user: { ...state.user, ...patch } });
}

export const authStore = {
  subscribe(listener: () => void) {
    listeners.add(listener);
    return () => listeners.delete(listener);
  },
  getState() {
    return state;
  },
  getServerSnapshot() {
    return INITIAL_STATE;
  },
  hydrate,
  login,
  logout,
  refresh,
  verifySession,
  clearSession,
  changePassword,
  updateUser,
};

if (typeof window !== "undefined") {
  setAccessTokenRefresher(async () => {
    try {
      const result = await authStore.refresh();
      return result.access;
    } catch (error) {
      if (state.status === "authenticated") throw error;
      return null;
    }
  });
}

export function useAuthState() {
  return useSyncExternalStore(
    authStore.subscribe,
    authStore.getState,
    authStore.getServerSnapshot,
  );
}
