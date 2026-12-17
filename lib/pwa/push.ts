"use client";

import { getPushConfig, subscribePush, unsubscribePush } from "@/services/notifications";

export type PushSupport = "supported" | "unsupported" | "ios-needs-install";

function isIos() {
  return /iphone|ipad|ipod/i.test(navigator.userAgent) || (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);
}

function isStandalone() {
  return (
    window.matchMedia("(display-mode: standalone)").matches ||
    (navigator as Navigator & { standalone?: boolean }).standalone === true
  );
}

export function pushSupport(): PushSupport {
  if (typeof window === "undefined") return "unsupported";
  const apis = "serviceWorker" in navigator && "PushManager" in window && "Notification" in window;
  if (isIos() && !isStandalone()) return "ios-needs-install";
  return apis ? "supported" : "unsupported";
}

function toKey(base64: string) {
  const padded = (base64 + "=".repeat((4 - (base64.length % 4)) % 4)).replace(/-/g, "+").replace(/_/g, "/");
  const raw = atob(padded);
  const bytes = new Uint8Array(new ArrayBuffer(raw.length));
  for (let i = 0; i < raw.length; i += 1) bytes[i] = raw.charCodeAt(i);
  return bytes;
}

function sameKey(subscription: PushSubscription, key: Uint8Array) {
  const current = subscription.options.applicationServerKey;
  if (!current) return false;
  const bytes = new Uint8Array(current);
  return bytes.length === key.length && bytes.every((b, i) => b === key[i]);
}

async function registration() {
  const existing = await navigator.serviceWorker.getRegistration("/");
  if (existing) return existing;
  throw new Error("As notificações no dispositivo só funcionam na versão publicada da app.");
}

export async function currentSubscription() {
  if (pushSupport() !== "supported") return null;
  const reg = await navigator.serviceWorker.getRegistration("/");
  return (await reg?.pushManager.getSubscription()) ?? null;
}

export async function enablePush(accessToken?: string) {
  const permission = await Notification.requestPermission();
  if (permission !== "granted") {
    throw new Error(
      permission === "denied"
        ? "As notificações estão bloqueadas neste browser. Permita-as nas definições do site."
        : "É preciso permitir as notificações para as receber neste dispositivo.",
    );
  }
  const config = await getPushConfig(accessToken);
  if (!config.enabled || !config.public_key) {
    throw new Error("O servidor ainda não tem as notificações push configuradas.");
  }
  const key = toKey(config.public_key);
  const reg = await registration();
  let subscription = await reg.pushManager.getSubscription();
  if (subscription && !sameKey(subscription, key)) {
    await subscription.unsubscribe();
    subscription = null;
  }
  subscription ??= await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: key });
  await subscribePush(subscription.toJSON(), accessToken);
  return subscription;
}

export async function disablePush(accessToken?: string) {
  const subscription = await currentSubscription();
  if (!subscription) return;
  await unsubscribePush(subscription.endpoint, accessToken).catch(() => undefined);
  await subscription.unsubscribe();
}

export async function syncPush(accessToken?: string) {
  if (pushSupport() !== "supported" || Notification.permission !== "granted") return;
  const subscription = await currentSubscription();
  if (subscription) await subscribePush(subscription.toJSON(), accessToken);
}

export async function forgetPushOnServer(accessToken?: string) {
  const subscription = await currentSubscription().catch(() => null);
  if (subscription) await unsubscribePush(subscription.endpoint, accessToken).catch(() => undefined);
}
