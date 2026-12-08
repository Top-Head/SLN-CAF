"use client";

import { useEffect } from "react";

import { bootOffline } from "@/lib/offline";

const BUILD_VERSION = process.env.NEXT_PUBLIC_BUILD_VERSION ?? "dev";

/**
 * Arranca a camada offline no navegador:
 * - regista o Service Worker (só em produção: em `next dev` o HMR não convive com a cache);
 * - inicia o motor de sincronização (fila `sync_queue`, pull periódico, eventos online/offline).
 */
export function OfflineRuntime() {
  useEffect(() => {
    bootOffline();

    if (process.env.NODE_ENV !== "production" || !("serviceWorker" in navigator)) return;

    navigator.serviceWorker
      .register(`/sw.js?v=${encodeURIComponent(BUILD_VERSION)}`, {
        scope: "/",
        updateViaCache: "none",
      })
      .catch((error: unknown) => {
        console.error("[offline] não foi possível registar o Service Worker", error);
      });

    // Pede ao navegador para não apagar a base local quando houver pouco espaço.
    void navigator.storage?.persist?.().catch(() => false);
  }, []);

  return null;
}
