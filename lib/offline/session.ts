"use client";

import { v4 as uuidv4 } from "uuid";

import { authStore } from "@/stores/use-auth.store";

import { openDatabaseFor, type OfflineDatabase } from "./db";

/** UUID v4 gerado no cliente para registos criados offline. */
export function newId(): string {
  return uuidv4();
}

/** Chave da sessão atual (um utilizador = uma base local), ou `null` sem sessão. */
export function sessionKey(): string | null {
  authStore.hydrate();
  const { accessToken, user } = authStore.getState();
  if (!accessToken) return null;
  return String(user?.id ?? user?.email ?? "default");
}

/** Base local do utilizador com sessão (abre/troca conforme a sessão). */
export function getDb(): OfflineDatabase | null {
  return openDatabaseFor(sessionKey());
}

export function requireDb(): OfflineDatabase {
  const db = getDb();
  if (!db) throw new Error("Inicie sessão para guardar alterações.");
  return db;
}

export function currentAccessToken(): string | undefined {
  authStore.hydrate();
  return authStore.getState().accessToken ?? undefined;
}
