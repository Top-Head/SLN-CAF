import { decodeJwtClaims } from "./auth/jwt";

export type HttpMethod = "GET" | "POST" | "PUT" | "PATCH" | "DELETE";

export type ApiResponse<T> = {
  data: T;
};

/** Resposta paginada padrão do DRF (`PageNumberPagination`). */
export type Paginated<T> = {
  count: number;
  next: string | null;
  previous: string | null;
  results: T[];
};

/**
 * Normaliza uma listagem para `Paginated<T>`. Alguns endpoints (ex.:
 * `/api/teacher/*`) devolvem uma lista simples ou um único objeto, apesar de
 * o schema os documentar como paginados.
 */
export function toPaginated<T>(data: unknown): Paginated<T> {
  if (Array.isArray(data)) {
    return { count: data.length, next: null, previous: null, results: data as T[] };
  }
  if (data && typeof data === "object") {
    const record = data as Partial<Paginated<T>>;
    if (Array.isArray(record.results)) {
      return {
        count: typeof record.count === "number" ? record.count : record.results.length,
        next: record.next ?? null,
        previous: record.previous ?? null,
        results: record.results,
      };
    }
    return { count: 1, next: null, previous: null, results: [data as T] };
  }
  return { count: 0, next: null, previous: null, results: [] };
}

export type QueryValue =string | number | boolean | null | undefined;

/** Acrescenta a query string a `path`, ignorando valores vazios. */
export function withQuery(
  path: string,
  params: Record<string, QueryValue> = {},
): string {
  const search = new URLSearchParams();

  for (const [key, value] of Object.entries(params)) {
    if (value === undefined || value === null) continue;
    const text = String(value).trim();
    if (text) search.set(key, text);
  }

  const query = search.toString();
  return query ? `${path}?${query}` : path;
}

export async function fetchAllPages<T>(
  fetchPage: (page: number) => Promise<Paginated<T>>,
  maxPages = 50,
): Promise<T[]> {
  const items: T[] = [];

  for (let page = 1; page <= maxPages; page += 1) {
    const result = await fetchPage(page);
    items.push(...result.results);
    if (!result.next) break;
  }

  return items;
}

export type RequestConfig = {
  accessToken?: string;
  cache?: RequestCache;
  fallbackErrorMessage?: string;
  /** "blob" devolve o corpo binário (ex.: PDF) em vez de JSON. */
  responseType?: "json" | "blob";
  offlineCache?: boolean;
};

/**
 * Cache de respostas GET usada sem rede (registada pela camada offline, para
 * este módulo não depender do IndexedDB).
 */
export type ResponseCache = {
  shouldCache(path: string): boolean;
  read(path: string): Promise<{ data: unknown } | undefined>;
  write(path: string, data: unknown): Promise<void>;
};

let responseCache: ResponseCache | null = null;

export function setResponseCache(cache: ResponseCache | null) {
  responseCache = cache;
}

/** Tempo máximo de espera por um GET quando já há uma cópia local. */
const CACHED_GET_TIMEOUT_MS = 8_000;

type AccessTokenRefresher = () => Promise<string | null>;

let accessTokenRefresher: AccessTokenRefresher | null = null;

export function setAccessTokenRefresher(
  refresher: AccessTokenRefresher | null,
) {
  accessTokenRefresher = refresher;
}

const API_BASE_URL = (process.env.NEXT_PUBLIC_API_URL ?? "")
  .trim()
  .replace(/\/+$/, "");

const DEFAULT_ERROR_MESSAGE = "Não foi possível concluir o pedido.";

/** `status` 0 = o pedido nem chegou ao servidor (sem rede, DNS, CORS, timeout). */
export class ApiError extends Error {
  readonly status: number;
  readonly details: unknown;

  constructor(message: string, status: number, details?: unknown) {
    super(message);
    this.name = "ApiError";
    this.status = status;
    this.details = details;
  }
}

function parseBody(text: string): unknown {
  if (!text) return null;

  try {
    return JSON.parse(text);
  } catch {
    return text;
  }
}

function isAccessTokenExpired(token: string): boolean {
  const claims = decodeJwtClaims(token);
  const exp = claims?.exp;

  if (typeof exp !== "number") return true;

  return exp * 1000 <= Date.now() + 30_000;
}

function shouldRefreshAccessToken(status: number, token: string): boolean {
  if (status === 401) return true;
  if (status === 403) return isAccessTokenExpired(token);

  return false;
}

/** Página HTML de erro do servidor (ex.: "Server Error (500)" do Django). */
const looksLikeHtml = (text: string) => /^\s*<(!doctype|html)/i.test(text);

function extractErrorMessage(data: unknown, fallback: string): string {
  // Nunca mostrar HTML cru ao utilizador.
  if (typeof data === "string" && data.trim() && !looksLikeHtml(data)) return data;

  if (!data || typeof data !== "object") return fallback;

  const record = data as Record<string, unknown>;

  if (typeof record.detail === "string") return record.detail;
  if (typeof record.message === "string") return record.message;

  const firstValue = Object.values(record)[0];

  if (typeof firstValue === "string") return firstValue;
  if (Array.isArray(firstValue) && typeof firstValue[0] === "string") {
    return firstValue[0];
  }

  return fallback;
}

export function isNetworkError(error: unknown): boolean {
  return error instanceof ApiError && error.status === 0;
}

const NETWORK_ERROR_MESSAGE =
  "Sem ligação ao servidor. As alterações ficam guardadas neste dispositivo.";

async function request<T>(
  method: HttpMethod,
  path: string,
  body?: unknown,
  config: RequestConfig = {},
  isRetry = false,
): Promise<T> {
  if (!API_BASE_URL) {
    throw new ApiError(
      "A variável NEXT_PUBLIC_API_URL não está configurada.",
      500,
    );
  }

  const cache =
    method === "GET" &&
    config.responseType !== "blob" &&
    config.offlineCache !== false &&
    responseCache?.shouldCache(path)
      ? responseCache
      : null;

  if (!cache) return send<T>(method, path, body, config, isRetry);

  const cached = await cache.read(path).catch(() => undefined);
  const offline = typeof navigator !== "undefined" && navigator.onLine === false;
  if (cached && offline) return cached.data as T;

  try {
    const fresh = cached
      ? await withTimeout(send<T>(method, path, body, config, isRetry), CACHED_GET_TIMEOUT_MS)
      : await send<T>(method, path, body, config, isRetry);
    void cache.write(path, fresh).catch(() => undefined);
    return fresh;
  } catch (error) {
    if (cached && isNetworkError(error)) return cached.data as T;
    throw error;
  }
}

function withTimeout<T>(promise: Promise<T>, ms: number): Promise<T> {
  return new Promise<T>((resolve, reject) => {
    const timer = setTimeout(
      () => reject(new ApiError(NETWORK_ERROR_MESSAGE, 0)),
      ms,
    );
    promise.then(
      (value) => {
        clearTimeout(timer);
        resolve(value);
      },
      (error: unknown) => {
        clearTimeout(timer);
        reject(error);
      },
    );
  });
}

async function send<T>(
  method: HttpMethod,
  path: string,
  body: unknown,
  config: RequestConfig,
  isRetry: boolean,
): Promise<T> {
  const isFormData = typeof FormData !== "undefined" && body instanceof FormData;

  let response: Response;
  try {
    response = await fetch(new URL(path, `${API_BASE_URL}/`), {
      method,
      headers: {
        Accept: config.responseType === "blob" ? "*/*" : "application/json",
        ...(body !== undefined && !isFormData ? { "Content-Type": "application/json" } : {}),
        ...(config.accessToken
          ? { Authorization: `Bearer ${config.accessToken}` }
          : {}),
      },
      ...(body !== undefined ? { body: isFormData ? (body as BodyInit) : JSON.stringify(body) } : {}),
      ...(config.cache ? { cache: config.cache } : {}),
    });
  } catch (cause) {
    throw new ApiError(NETWORK_ERROR_MESSAGE, 0, cause);
  }

  if (response.ok && config.responseType === "blob") {
    return (await response.blob()) as T;
  }

  const data = parseBody(await response.text());

  if (!response.ok) {
    const refresher = accessTokenRefresher;

    if (
      !isRetry &&
      config.accessToken &&
      refresher &&
      shouldRefreshAccessToken(response.status, config.accessToken)
    ) {
      const accessToken = await refresher();

      if (accessToken) {
        return send<T>(method, path, body, { ...config, accessToken }, true);
      }

      throw new ApiError(
        "Sessão expirada. Inicie sessão novamente.",
        401,
        data,
      );
    }

    const fallback =
      response.status >= 500
        ? `O servidor teve um erro (${response.status}). Tente novamente mais tarde.`
        : (config.fallbackErrorMessage ?? DEFAULT_ERROR_MESSAGE);

    throw new ApiError(extractErrorMessage(data, fallback), response.status, data);
  }

  return data as T;
}

export const API = {
  async get<T>(path: string, config?: RequestConfig): Promise<ApiResponse<T>> {
    return { data: await request<T>("GET", path, undefined, config) };
  },

  async post<T>(
    path: string,
    body?: unknown,
    config?: RequestConfig,
  ): Promise<ApiResponse<T>> {
    return { data: await request<T>("POST", path, body, config) };
  },

  async put<T>(
    path: string,
    body?: unknown,
    config?: RequestConfig,
  ): Promise<ApiResponse<T>> {
    return { data: await request<T>("PUT", path, body, config) };
  },

  async patch<T>(
    path: string,
    body?: unknown,
    config?: RequestConfig,
  ): Promise<ApiResponse<T>> {
    return { data: await request<T>("PATCH", path, body, config) };
  },

  async delete<T>(
    path: string,
    config?: RequestConfig,
  ): Promise<ApiResponse<T>> {
    return { data: await request<T>("DELETE", path, undefined, config) };
  },
};
