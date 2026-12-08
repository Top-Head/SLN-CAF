"use client";

import { useEffect } from "react";

import { bootOffline } from "@/lib/offline";

const BUILD_VERSION = process.env.NEXT_PUBLIC_BUILD_VERSION ?? "dev";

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

    void navigator.storage?.persist?.().catch(() => false);
  }, []);

  return null;
}
