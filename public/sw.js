/* Service Worker do SLN-CAF: abre a aplicação sem internet.
 *
 * - Ficheiros estáticos (`/_next/static`, ícones, imagens, fontes): cache-first.
 * - Páginas (navegações): network-first, com a última cópia guardada como
 *   recurso e `/offline.html` se a página nunca foi aberta.
 * - Pedidos RSC do router do Next.js: só rede. Se falharem, o Next faz uma
 *   navegação normal, que este SW serve a partir da cache.
 * - A API (outro domínio) não passa por aqui: os dados vêm do IndexedDB.
 *
 * A versão vem do URL de registo (`/sw.js?v=<build>`), por isso cada build
 * novo instala caches novas e apaga as antigas.
 */
const VERSION = new URL(self.location.href).searchParams.get("v") || "dev";
const STATIC_CACHE = `sln-caf-static-${VERSION}`;
const PAGES_CACHE = `sln-caf-pages-${VERSION}`;
const OFFLINE_URL = "/offline.html";
const NAVIGATION_TIMEOUT_MS = 4000;

/** Páginas guardadas na instalação, para abrirem offline mesmo sem visita prévia. */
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
  "/diretor-de-turma",
  "/diretor-de-turma/dashboard",
  "/diretor-de-turma/estatistica-da-turma",
  "/diretor-de-turma/pauta-trimestral",
  "/diretor-de-turma/perfil",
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

/** Respostas com redirect não podem servir navegações: copia-as. */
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

  // Guarda também os JS/CSS de que a página precisa para arrancar.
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
  network.catch(() => undefined); // evita "unhandled rejection" quando se usa a cache

  try {
    return await Promise.race([network, timeout(NAVIGATION_TIMEOUT_MS)]);
  } catch {
    // Rede lenta ou inexistente: usa a cópia guardada; sem cópia, espera pela rede.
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
