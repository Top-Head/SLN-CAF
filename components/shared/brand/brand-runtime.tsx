"use client";

import { useEffect } from "react";

import { brandStore, loadBrand } from "@/lib/brand/brand-store";
import { authStore } from "@/stores/use-auth.store";

const ACTIVITY_KEY = "sln-caf.last-activity";
const CHECK_MS = 30_000;
const ACTIVITY_EVENTS = ["pointerdown", "keydown", "wheel", "touchstart"] as const;

function markActivity() {
  try {
    localStorage.setItem(ACTIVITY_KEY, String(Date.now()));
  } catch {}
}

function lastActivity() {
  try {
    return Number(localStorage.getItem(ACTIVITY_KEY)) || Date.now();
  } catch {
    return Date.now();
  }
}

/** Aplica a marca da instituição e termina a sessão por inactividade (Definições → Segurança). */
export function BrandRuntime() {
  useEffect(() => {
    void loadBrand();
    const onFocus = () => void loadBrand();
    window.addEventListener("focus", onFocus);
    return () => window.removeEventListener("focus", onFocus);
  }, []);

  useEffect(() => {
    let throttled = 0;
    const onActivity = () => {
      const now = Date.now();
      if (now - throttled < 5_000) return;
      throttled = now;
      markActivity();
    };
    ACTIVITY_EVENTS.forEach((event) => window.addEventListener(event, onActivity, { passive: true }));

    const check = () => {
      const minutes = brandStore.getState().settings.inactivity_minutes;
      const auth = authStore.getState();
      if (!minutes || auth.status !== "authenticated") return;
      if (Date.now() - lastActivity() < minutes * 60_000) return;
      void authStore.logout().finally(() => {
        window.location.replace("/login?motivo=inactividade");
      });
    };
    authStore.hydrate();
    check();
    markActivity();
    const timer = window.setInterval(check, CHECK_MS);
    document.addEventListener("visibilitychange", check);
    return () => {
      ACTIVITY_EVENTS.forEach((event) => window.removeEventListener(event, onActivity));
      window.clearInterval(timer);
      document.removeEventListener("visibilitychange", check);
    };
  }, []);

  return null;
}
