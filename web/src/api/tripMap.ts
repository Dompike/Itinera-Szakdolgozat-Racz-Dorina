import { apiFetch } from './client.ts';

export type MapPoint = [longitude: number, latitude: number];

export type MapLeg =
  | { status: 'found'; line: MapPoint[]; meters: number; seconds: number }
  | { status: 'missing-place' | 'no-route' | 'unavailable' | 'same-place' };

export type DayMapData = {
  center: MapPoint | null;
  points: { id: string; activityId: string; label: string; coordinate: MapPoint | null; status: 'found' | 'not-found' | 'unavailable' }[];
  legs: (MapLeg | null)[];
  routingAttribution: string;
};

export function getTripDayMap(tripId: string, day: number, signal: AbortSignal) {
  return apiFetch<DayMapData>(`/api/trips/${encodeURIComponent(tripId)}/map/${day || 'all'}`, { signal });
}
