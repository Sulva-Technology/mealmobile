/**
 * Direct HTTP client for the Meal Direct backend (api.mealdirectly.com).
 *
 * Mobile apps talk to the backend themselves: no Next.js proxy, no web host in
 * between. This client owns the bearer token, refreshes it through
 * POST /auth/refresh when it expires, and adds an Idempotency-Key to every
 * mutating request (reused on the retry after a refresh, so a refund or a
 * status change never runs twice).
 */

export class ApiError extends Error {
  code: string;
  status: number;
  details?: unknown;
  constructor(message: string, code: string, status: number, details?: unknown) {
    super(message);
    this.name = 'ApiError';
    this.code = code;
    this.status = status;
    this.details = details;
  }
}

export interface TokenPair {
  accessToken: string;
  refreshToken: string;
  /** Epoch ms when the access token expires, if the backend told us. */
  expiresAt?: number;
}

/** Shape returned by /auth/<role>/login and /auth/refresh. */
export interface AuthTokensResponse {
  accessToken?: string;
  refreshToken?: string;
  expiresIn?: number;
  user?: { id: string; email?: string | null; [k: string]: unknown };
  message?: string;
}

export type ReqOpts = Omit<RequestInit, 'body'> & {
  body?: unknown;
  idempotencyKey?: string;
};

export interface HttpClientOptions {
  /** e.g. https://api.mealdirectly.com/v1 */
  baseUrl: string;
  getTokens: () => TokenPair | null;
  setTokens: (tokens: TokenPair | null) => void | Promise<void>;
  newIdempotencyKey: () => string;
  /** Called once the refresh token is rejected: the user must sign in again. */
  onSessionExpired?: () => void;
  timeoutMs?: number;
}

const MUTATING = new Set(['POST', 'PUT', 'PATCH', 'DELETE']);

export function toTokenPair(data: AuthTokensResponse, fallbackRefresh?: string): TokenPair | null {
  const accessToken = data?.accessToken;
  const refreshToken = data?.refreshToken ?? fallbackRefresh;
  if (!accessToken || !refreshToken) return null;
  return {
    accessToken,
    refreshToken,
    expiresAt: typeof data.expiresIn === 'number' ? Date.now() + data.expiresIn * 1000 : undefined,
  };
}

/** Build a query string, dropping undefined/null/empty values. */
export type Query = Record<string, string | number | boolean | undefined | null>;
export function qs(params?: Query): string {
  if (!params) return '';
  const parts: string[] = [];
  for (const [k, v] of Object.entries(params)) {
    if (v === undefined || v === null || v === '') continue;
    // Backend caps list page size at 100.
    const value = k === 'limit' ? String(Math.min(Number(v) || 0, 100)) : String(v);
    parts.push(`${encodeURIComponent(k)}=${encodeURIComponent(value)}`);
  }
  return parts.length ? `?${parts.join('&')}` : '';
}

async function parseError(res: Response): Promise<ApiError> {
  let body: any;
  try {
    body = await res.json();
  } catch {
    /* non-JSON */
  }
  // Backend errors come either bare ({code,message}) or wrapped ({error:{...}}).
  const err = body?.error ?? body;
  const message = Array.isArray(err?.message) ? err.message.join(', ') : err?.message;
  return new ApiError(
    message || `Request failed with status ${res.status}`,
    err?.code || String(res.status),
    res.status,
    err?.details,
  );
}

type RefreshResult = 'ok' | 'invalid' | 'network';

export function createHttpClient(opts: HttpClientOptions) {
  const base = opts.baseUrl.replace(/\/+$/, '');
  // Generous: the API host can take ~30s to wake from idle.
  const timeoutMs = opts.timeoutMs ?? 45_000;
  let refreshing: Promise<RefreshResult> | null = null;

  async function send(url: string, init: RequestInit): Promise<Response> {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), timeoutMs);
    try {
      return await fetch(url, { ...init, signal: controller.signal });
    } catch (e) {
      const aborted = (e as Error)?.name === 'AbortError';
      throw new ApiError(
        aborted ? 'The server took too long to respond. Pull down to retry.' : 'Network error. Check your connection.',
        aborted ? 'TIMEOUT' : 'NETWORK',
        0,
      );
    } finally {
      clearTimeout(timer);
    }
  }

  function refresh(): Promise<RefreshResult> {
    const current = opts.getTokens();
    if (!current?.refreshToken) return Promise.resolve('invalid');
    if (!refreshing) {
      refreshing = (async (): Promise<RefreshResult> => {
        try {
          const res = await send(`${base}/auth/refresh`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
            body: JSON.stringify({ refreshToken: current.refreshToken }),
          });
          if (!res.ok) return res.status >= 500 ? 'network' : 'invalid';
          const pair = toTokenPair(await res.json(), current.refreshToken);
          if (!pair) return 'invalid';
          await opts.setTokens(pair);
          return 'ok';
        } catch {
          return 'network';
        }
      })().finally(() => {
        refreshing = null;
      });
    }
    return refreshing;
  }

  async function expire() {
    await opts.setTokens(null);
    opts.onSessionExpired?.();
  }

  async function request<T = unknown>(path: string, options: ReqOpts = {}, canRetry = true): Promise<T> {
    const method = (options.method ?? 'GET').toUpperCase();
    const idempotencyKey =
      options.idempotencyKey ?? (MUTATING.has(method) ? opts.newIdempotencyKey() : undefined);

    // Refresh a little before expiry so requests rarely bounce off a 401.
    const before = opts.getTokens();
    if (before?.expiresAt && Date.now() > before.expiresAt - 60_000) {
      const r = await refresh();
      if (r === 'invalid') {
        await expire();
        throw new ApiError('Your session has expired. Sign in again.', 'UNAUTHENTICATED', 401);
      }
    }

    const tokens = opts.getTokens();
    const headers: Record<string, string> = { Accept: 'application/json' };
    if (options.headers) Object.assign(headers, options.headers as Record<string, string>);
    if (options.body !== undefined) headers['Content-Type'] = 'application/json';
    if (tokens?.accessToken) headers.Authorization = `Bearer ${tokens.accessToken}`;
    if (idempotencyKey) headers['Idempotency-Key'] = idempotencyKey;

    const { body, idempotencyKey: _ignored, ...rest } = options;
    const res = await send(`${base}${path}`, {
      ...rest,
      method,
      headers,
      body: body === undefined ? undefined : JSON.stringify(body),
    });

    if (res.status === 401 && canRetry && tokens?.refreshToken) {
      const r = await refresh();
      if (r === 'ok') return request<T>(path, { ...options, idempotencyKey }, false);
      if (r === 'invalid') {
        await expire();
        throw new ApiError('Your session has expired. Sign in again.', 'UNAUTHENTICATED', 401);
      }
      throw new ApiError('Network error. Check your connection.', 'NETWORK', 0);
    }

    if (!res.ok) throw await parseError(res);
    if (res.status === 204) return null as T;
    try {
      return (await res.json()) as T;
    } catch {
      return null as T;
    }
  }

  /** Unauthenticated POST (login, password reset). */
  async function publicPost<T = unknown>(path: string, body: unknown): Promise<T> {
    const res = await send(`${base}${path}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
      body: JSON.stringify(body),
    });
    if (!res.ok) throw await parseError(res);
    return (await res.json()) as T;
  }

  return { request, publicPost, refresh, baseUrl: base };
}

export type HttpClient = ReturnType<typeof createHttpClient>;
