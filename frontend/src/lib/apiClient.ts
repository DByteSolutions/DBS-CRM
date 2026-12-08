import { ApiErrorCode, ApiResponse, PaginationMeta } from '@dream-byte/shared';

export class ApiClientError extends Error {
  public readonly status: number;
  public readonly code: ApiErrorCode | 'NETWORK_ERROR' | 'TIMEOUT_ERROR';
  public readonly details?: unknown;
  public readonly requestId?: string;

  constructor(params: {
    message: string;
    status: number;
    code: ApiErrorCode | 'NETWORK_ERROR' | 'TIMEOUT_ERROR';
    details?: unknown;
    requestId?: string;
  }) {
    super(params.message);
    this.name = 'ApiClientError';
    this.status = params.status;
    this.code = params.code;
    this.details = params.details;
    this.requestId = params.requestId;
  }
}

export interface ApiRequestOptions {
  method?: 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE';
  body?: unknown;
  headers?: Record<string, string>;
  signal?: AbortSignal;
  timeoutMs?: number;
  skipUnauthorizedHook?: boolean;
}

const DEFAULT_TIMEOUT_MS = 15_000;
const STATE_CHANGING_METHODS = new Set(['POST', 'PUT', 'PATCH', 'DELETE']);

export function getApiBaseUrl(): string {
  // In production on Vercel, NEXT_PUBLIC_API_URL is set to /api/v1 (a relative
  // path on the same origin). The Next.js rewrite proxy forwards those requests
  // to the Render backend server-side, keeping all cookies same-origin.
  //
  // In local development, NEXT_PUBLIC_API_URL is unset (or points to
  // http://localhost:5001/api/v1) and the browser talks directly to the
  // Express dev server.
  const configured =
    typeof process !== 'undefined' ? process.env.NEXT_PUBLIC_API_URL : undefined;
  return (configured && configured.trim()) || 'http://localhost:5001/api/v1';
}

function readCookieValue(name: string): string | undefined {
  if (typeof document === 'undefined') {
    return undefined;
  }
  const prefix = `${encodeURIComponent(name)}=`;
  const parts = document.cookie.split(';');
  for (const part of parts) {
    const trimmed = part.trim();
    if (trimmed.startsWith(prefix)) {
      return decodeURIComponent(trimmed.slice(prefix.length));
    }
  }
  return undefined;
}

let inMemoryCsrfToken: string | null = null;
let unauthorizedHandler: (() => void) | null = null;

export function setApiUnauthorizedHandler(handler: (() => void) | null): void {
  unauthorizedHandler = handler;
}

export function clearInMemoryCsrfToken(): void {
  inMemoryCsrfToken = null;
}

export function setInMemoryCsrfToken(token: string | null): void {
  inMemoryCsrfToken = token;
}

export async function fetchCsrfToken(signal?: AbortSignal): Promise<string> {
  const data = await apiRequest<{ csrfToken: string }>('/auth/csrf', {
    method: 'GET',
    signal,
    skipUnauthorizedHook: true,
  });
  inMemoryCsrfToken = data.csrfToken;
  return data.csrfToken;
}

export async function resolveCsrfTokenForMutation(signal?: AbortSignal): Promise<string> {
  const cookieToken = readCookieValue('dbs_csrf');
  if (cookieToken && cookieToken.length >= 16) {
    inMemoryCsrfToken = cookieToken;
    return cookieToken;
  }
  if (inMemoryCsrfToken && inMemoryCsrfToken.length >= 16) {
    return inMemoryCsrfToken;
  }
  return fetchCsrfToken(signal);
}

// Dedupe concurrent identical GET requests: on initial page load several
// providers/components frequently request the same endpoint at once. Sharing
// the in-flight promise halves the backend/proxy round-trips without any
// caching — each new call after completion still hits the network.
const inFlightGetRequests = new Map<string, Promise<unknown>>();

export async function apiRequest<T>(
  path: string,
  options: ApiRequestOptions = {}
): Promise<T> {
  const method = options.method ?? 'GET';

  if (method === 'GET' && !options.signal && !options.skipUnauthorizedHook) {
    const dedupeKey = `${getApiBaseUrl().replace(/\/+$/, '')}${path.startsWith('/') ? path : `/${path}`}`;
    const existing = inFlightGetRequests.get(dedupeKey);
    if (existing) {
      return existing as Promise<T>;
    }
    const promise = apiRequestInternal<T>(path, options).finally(() => {
      inFlightGetRequests.delete(dedupeKey);
    });
    inFlightGetRequests.set(dedupeKey, promise);
    return promise;
  }

  return apiRequestInternal<T>(path, options);
}

export async function apiRequestPaginated<T>(
  path: string,
  options: ApiRequestOptions = {}
): Promise<{ items: T[]; pagination: PaginationMeta }> {
  const response = await requestEnvelope<T[] | { items: T[]; pagination: PaginationMeta }>(path, options);
  const data = response.data;
  const items = Array.isArray(data) ? data : data?.items;
  const pagination = Array.isArray(data) ? response.meta?.pagination : data?.pagination;

  if (!Array.isArray(items) || !pagination) {
    throw new ApiClientError({
      message: 'The server returned an invalid paginated response.',
      status: 200,
      code: 'INTERNAL_SERVER_ERROR',
      requestId: response.meta?.requestId,
    });
  }

  return { items, pagination };
}

async function apiRequestInternal<T>(path: string, options: ApiRequestOptions): Promise<T> {
  return (await requestEnvelope<T>(path, options)).data as T;
}

async function requestEnvelope<T>(
  path: string,
  options: ApiRequestOptions
): Promise<ApiResponse<T>> {
  const method = options.method ?? 'GET';
  const baseUrl = getApiBaseUrl().replace(/\/+$/, '');
  const normalizedPath = path.startsWith('/') ? path : `/${path}`;
  const url = `${baseUrl}${normalizedPath}`;

  const controller = new AbortController();
  const timeoutMs = options.timeoutMs ?? DEFAULT_TIMEOUT_MS;
  const timeoutId = setTimeout(() => controller.abort(), timeoutMs);

  const onExternalAbort = () => controller.abort();
  if (options.signal) {
    if (options.signal.aborted) {
      clearTimeout(timeoutId);
      throw new ApiClientError({
        message: 'Request was cancelled.',
        status: 0,
        code: 'NETWORK_ERROR',
      });
    }
    options.signal.addEventListener('abort', onExternalAbort, { once: true });
  }

  try {
    const headers: Record<string, string> = {
      Accept: 'application/json',
      'X-DBS-Client': 'CRM',
      ...(options.headers ?? {}),
    };

    if (options.body !== undefined) {
      headers['Content-Type'] = 'application/json';
    }

    if (STATE_CHANGING_METHODS.has(method)) {
      const csrfToken = await resolveCsrfTokenForMutation(controller.signal);
      headers['X-CSRF-Token'] = csrfToken;
    }

    const response = await fetch(url, {
      method,
      credentials: 'include',
      headers,
      body: options.body !== undefined ? JSON.stringify(options.body) : undefined,
      signal: controller.signal,
    });

    let payload: ApiResponse<T> | null = null;
    try {
      payload = (await response.json()) as ApiResponse<T>;
    } catch {
      payload = null;
    }

    if (!response.ok || !payload?.success) {
      if (response.status === 401 && !options.skipUnauthorizedHook && unauthorizedHandler) {
        unauthorizedHandler();
      }

      throw new ApiClientError({
        message:
          payload?.message ||
          `Request failed with status ${response.status}.`,
        status: response.status,
        code: payload?.error?.code ?? 'INTERNAL_SERVER_ERROR',
        details: payload?.error?.details,
        requestId: payload?.meta?.requestId,
      });
    }

    return payload;
  } catch (err) {
    if (err instanceof ApiClientError) {
      throw err;
    }
    if (err instanceof DOMException && err.name === 'AbortError') {
      throw new ApiClientError({
        message: 'Request timed out or was cancelled.',
        status: 0,
        code: 'TIMEOUT_ERROR',
      });
    }
    throw new ApiClientError({
      message: 'Unable to reach authentication server. Please verify your connection.',
      status: 0,
      code: 'NETWORK_ERROR',
    });
  } finally {
    clearTimeout(timeoutId);
    if (options.signal) {
      options.signal.removeEventListener('abort', onExternalAbort);
    }
  }
}
