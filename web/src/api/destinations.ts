import { apiFetch } from './client.ts';

export type Destination = {
  id: string;
  slug: string;
  name: string;
  country: string;
  tagline: string | null;
  bestSeason: string | null;
  avgDailyCost: number | null;
  costCurrency: string | null;
  imageRef: string | null;
  imageAlt: string | null;
  isFavorite: boolean;
};

export function getDestinations(): Promise<Destination[]> {
  return apiFetch<{ destinations: Destination[] }>('/api/destinations')
    .then(({ destinations }) => destinations);
}

export function setDestinationFavorite(slug: string, favorite: boolean): Promise<void> {
  return favorite
    ? apiFetch<void>(`/api/destinations/${encodeURIComponent(slug)}/favorite`, { method: 'PUT' })
    : apiFetch<void>(`/api/destinations/${encodeURIComponent(slug)}/favorite`, { method: 'DELETE' });
}
