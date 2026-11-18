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

export async function apiFetch<T>(path: string, options: RequestInit = {}): Promise<T> {
  const headers = new Headers(options.headers);
  if (options.body !== undefined) headers.set('Content-Type', 'application/json');

  const token = tokenStorage.get();
  if (token) headers.set('Authorization', `Bearer ${token}`);

  let response: Response;
  try {
    response = await fetch(path, { ...options, headers, credentials: 'include' });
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
