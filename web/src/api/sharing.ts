import { apiFetch } from './client.ts';

export type ShareOptions = { notes: boolean; stays: boolean; budget: boolean; budgetLimit: boolean };
export type ShareExpiry = 'never' | '7' | '30';
type ShareSettings = { options: ShareOptions; expiry: ShareExpiry };
export type TripShare = ShareSettings & { token: string | null; expiresAt: string | null };
const ownerPath = (id: string) => `/api/trips/${encodeURIComponent(id)}/share`;
const publicPath = (token: string) => `/api/shared/${encodeURIComponent(token)}`;

export function getTripShare(id: string) {
  return apiFetch<TripShare>(ownerPath(id));
}

export function saveTripShare(id: string, { options, expiry }: ShareSettings) {
  return apiFetch<TripShare>(ownerPath(id), { method: 'PUT', body: JSON.stringify({ ...options, expiry }) });
}

export function revokeTripShare(id: string) {
  return apiFetch<TripShare>(ownerPath(id), { method: 'DELETE' });
}

export function getSharedTrip(token: string) {
  return apiFetch<{ trip: SharedTrip }>(publicPath(token));
}

export function copySharedTrip(token: string) {
  return apiFetch<{ tripId: string }>(`${publicPath(token)}/copy`, { method: 'POST' });
}

export type SharedTrip = {
  title: string; destination: string; country: string | null; summary: string | null;
  start: string; end: string; travelers: number; style: string; currency: string;
  owner: { name: string }; imageRef: string | null; imgAlt: string | null; share: ShareOptions;
  days: { date: string; title: string | null; items: {
    id: string; t: string; title: string; place: string; cat: string; note?: string; cost?: number;
  }[] }[];
  stays: { icon: string; name: string; detail: string }[] | null;
  budgetLimit: number | null;
  budget: { categories: { label: string; icon: string; amount: number }[] } | null;
};
