const VERSION = new URL(self.location.href).searchParams.get("v") || "dev";
const STATIC_CACHE = `sln-caf-static-${VERSION}`;
const PAGES_CACHE = `sln-caf-pages-${VERSION}`;
const OFFLINE_URL = "/offline.html";
const NAVIGATION_TIMEOUT_MS = 4000;

const APP_ROUTES = [
  "/",
  "/login",
  "/dashboard",
  "/estudantes",
  "/professores",
  "/turmas",
  "/disciplinas",
  "/fluxo-academico",
  "/lancamento-de-notas",
  "/mini-pautas",
  "/pautas",
  "/estatisticas",
  "/periodos-de-lancamento",
  "/regras-de-avaliacao",
  "/codigos-de-acesso",
  "/historico-de-alteracoes",
  "/utilizadores",
  "/definicoes",
  "/perfil",
  "/boletim",
  "/teacher",
  "/teacher/dashboard",
  "/teacher/lancamento-de-notas",
  "/teacher/mini-pautas",
  "/teacher/turmas",
  "/teacher/perfil",
  "/teacher/minha-turma",
  "/teacher/estatistica-da-turma",
  "/teacher/pauta-da-turma",
];

const STATIC_FILES = [
  OFFLINE_URL,
  "/manifest.webmanifest",
  "/icons/pwa/icon-192.png",
  "/icons/pwa/icon-512.png",
  "/logo.svg",
];

const STATIC_PATTERN = /^\/(_next\/static\/|icons\/|images\/|logo|auth\/|favicon\.ico)/;
const ASSET_IN_HTML = /\/_next\/static\/[^"'\s)\\]+/g;

async function storable(response) {
  if (!response.redirected) return response;
  const body = await response.clone().blob();
  return new Response(body, {
    status: response.status,
    statusText: response.statusText,
    headers: response.headers,
  });
}

async function precacheRoute(route, pages, statics) {
  const response = await fetch(route, { credentials: "same-origin", cache: "no-store" });
  if (!response.ok) return;
  await pages.put(route, await storable(response.clone()));

  const html = await response.text();
  const assets = [...new Set(html.match(ASSET_IN_HTML) || [])];
  await Promise.allSettled(
    assets.map(async (asset) => {
      if (await statics.match(asset)) return;
      const res = await fetch(asset);
      if (res.ok) await statics.put(asset, res);
    }),
  );
}

self.addEventListener("install", (event) => {
  event.waitUntil(
    (async () => {
      const [statics, pages] = await Promise.all([caches.open(STATIC_CACHE), caches.open(PAGES_CACHE)]);
      await Promise.allSettled(STATIC_FILES.map((file) => statics.add(file)));
      await Promise.allSettled(APP_ROUTES.map((route) => precacheRoute(route, pages, statics)));
      await self.skipWaiting();
    })(),
  );
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    (async () => {
      const keep = new Set([STATIC_CACHE, PAGES_CACHE]);
      const names = await caches.keys();
      await Promise.all(
        names.filter((name) => name.startsWith("sln-caf-") && !keep.has(name)).map((name) => caches.delete(name)),
      );
      if (self.registration.navigationPreload) await self.registration.navigationPreload.enable();
      await self.clients.claim();
    })(),
  );
});

function isRscRequest(request, url) {
  return request.headers.get("RSC") === "1" || url.searchParams.has("_rsc");
}

async function cacheFirst(request) {
  const cache = await caches.open(STATIC_CACHE);
  const cached = await cache.match(request, { ignoreVary: true });
  if (cached) return cached;
  const response = await fetch(request);
  if (response.ok && response.type === "basic") await cache.put(request, response.clone());
  return response;
}

function timeout(ms) {
  return new Promise((_, reject) => setTimeout(() => reject(new Error("timeout")), ms));
}

async function networkFirstPage(event) {
  const { request } = event;
  const cache = await caches.open(PAGES_CACHE);
  const key = new URL(request.url).pathname;
  const fromCache = async () =>
    (await cache.match(key)) || (await cache.match(key, { ignoreSearch: true }));

  const network = (event.preloadResponse ? event.preloadResponse : Promise.resolve(undefined))
    .then((res) => res || fetch(request))
    .then((response) => {
      if (response.ok) {
        event.waitUntil(storable(response.clone()).then((copy) => cache.put(key, copy)));
      }
      return response;
    });
  network.catch(() => undefined);

  try {
    return await Promise.race([network, timeout(NAVIGATION_TIMEOUT_MS)]);
  } catch {
    const cached = await fromCache();
    if (cached) return cached;
    try {
      return await network;
    } catch {
      const offline = await caches.match(OFFLINE_URL);
      return (
        offline ||
        new Response("Sem ligação.", { status: 503, headers: { "Content-Type": "text/plain; charset=utf-8" } })
      );
    }
  }
}

self.addEventListener("fetch", (event) => {
  const { request } = event;
  if (request.method !== "GET") return;

  const url = new URL(request.url);
  if (url.origin !== self.location.origin) return;
  if (url.pathname.startsWith("/_next/webpack-hmr") || url.pathname === "/sw.js") return;
  if (isRscRequest(request, url)) return;

  if (request.mode === "navigate") {
    event.respondWith(networkFirstPage(event));
    return;
  }

  if (STATIC_PATTERN.test(url.pathname) || url.pathname === "/manifest.webmanifest") {
    event.respondWith(cacheFirst(request));
  }
});

self.addEventListener("message", (event) => {
  if (event.data === "SKIP_WAITING") self.skipWaiting();
});

const PUSH_ICON = "/icons/pwa/icon-192.png";

self.addEventListener("push", (event) => {
  let data = {};
  try {
    data = event.data ? event.data.json() : {};
  } catch {
    data = { title: event.data ? event.data.text() : "" };
  }
  const title = data.title || "SLN CAF";
  const url = data.url || "/";

  event.waitUntil(
    (async () => {
      const windows = await self.clients.matchAll({ type: "window", includeUncontrolled: true });
      const focused = windows.find((client) => client.focused && client.visibilityState === "visible");
      if (focused) {
        focused.postMessage({ type: "notification", notification: data });
        return;
      }
      await self.registration.showNotification(title, {
        body: data.body || "",
        icon: PUSH_ICON,
        badge: PUSH_ICON,
        tag: data.tag || data.id,
        renotify: true,
        silent: false,
        requireInteraction: data.level === "danger",
        vibrate: [200, 100, 200],
        timestamp: Date.now(),
        data: { url, id: data.id },
      });
    })(),
  );
});

self.addEventListener("notificationclick", (event) => {
  event.notification.close();
  const target = new URL(event.notification.data?.url || "/", self.location.origin).href;

  event.waitUntil(
    (async () => {
      const windows = await self.clients.matchAll({ type: "window", includeUncontrolled: true });
      const existing = windows.find((client) => new URL(client.url).origin === self.location.origin);
      if (existing) {
        await existing.focus();
        if ("navigate" in existing) await existing.navigate(target).catch(() => undefined);
        return;
      }
      await self.clients.openWindow(target);
    })(),
  );
});

self.addEventListener("pushsubscriptionchange", (event) => {
  event.waitUntil(
    self.clients
      .matchAll({ type: "window", includeUncontrolled: true })
      .then((windows) => windows.forEach((client) => client.postMessage({ type: "push-resubscribe" }))),
  );
});
