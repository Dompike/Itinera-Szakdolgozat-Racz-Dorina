/**
 * Közös segédfüggvény a backend REST API hívásához.
 *
 * Példa:
 *   const { trips } = await apiFetch<{ trips: Trip[] }>('/api/trips');
 *
 * – JSON-t küld és fogad,
 * – ha van elmentett token, hozzáadja az Authorization fejlécet,
 * – hibás válasz (4xx, 5xx) esetén ApiError-t dob a szerver üzenetével.
 */

const TOKEN_KEY = 'itinera:token';

export const tokenStorage = {
  get: () => localStorage.getItem(TOKEN_KEY),
  set: (token: string) => localStorage.setItem(TOKEN_KEY, token),
  clear: () => localStorage.removeItem(TOKEN_KEY),
};

export class ApiError extends Error {
  readonly status: number;
  readonly fields?: Record<string, string[]>;

  constructor(status: number, message: string, fields?: Record<string, string[]>) {
    super(message);
    this.status = status;
    this.fields = fields;
  }
}

let refreshing: { rejected: string; promise: Promise<string | null> } | undefined;
let renewed: { rejected: string; token: string } | undefined;

function renewSession(rejected: string) {
  const current = tokenStorage.get();
  if (current !== rejected) {
    return Promise.resolve(renewed?.rejected === rejected && renewed.token === current ? current : null);
  }
  if (refreshing?.rejected === rejected) return refreshing.promise;

  const promise = fetch('/api/auth/refresh', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: '{}',
    credentials: 'include',
  }).then(async (response) => {
    if (!response.ok) return null;
    const data = await response.json();
    if (typeof data?.token !== 'string' || !data.token || tokenStorage.get() !== rejected) return null;
    tokenStorage.set(data.token);
    renewed = { rejected, token: data.token };
    return data.token as string;
  }).catch(() => null).finally(() => {
    if (refreshing?.promise === promise) refreshing = undefined;
  });
  refreshing = { rejected, promise };
  return promise;
}

export async function fetchWithSession(path: string, options: RequestInit = {}): Promise<Response> {
  const headers = new Headers(options.headers);
  const token = tokenStorage.get();
  if (token) headers.set('Authorization', `Bearer ${token}`);
  const request = { ...options, headers, credentials: 'include' as const };
  const response = await fetch(path, request);
  const canRefresh = !path.startsWith('/api/auth/') || path === '/api/auth/me' || path === '/api/auth/password/change';
  if (response.status !== 401 || !token || !canRefresh || options.signal?.aborted) return response;

  const freshToken = await renewSession(token);
  if (!freshToken || options.signal?.aborted || tokenStorage.get() !== freshToken) return response;
  headers.set('Authorization', `Bearer ${freshToken}`);
  return fetch(path, request);
}

export async function apiFetch<T>(path: string, options: RequestInit = {}): Promise<T> {
  const headers = new Headers(options.headers);
  if (options.body !== undefined) headers.set('Content-Type', 'application/json');

  let response: Response;
  try {
    response = await fetchWithSession(path, { ...options, headers });
  } catch {
    throw new ApiError(0, 'A szerver nem érhető el. Fut a backend?');
  }

  const data = await response.json().catch(() => null);
  // 502/504 üres törzzsel: a fejlesztői proxy nem érte el a backendet
  if (!data && (response.status === 502 || response.status === 504)) {
    throw new ApiError(response.status, 'A szerver nem érhető el. Fut a backend?');
  }
  if (!response.ok) {
    throw new ApiError(response.status, data?.error ?? `Hiba történt (${response.status}).`, data?.fields);
  }
  return data as T;
}
