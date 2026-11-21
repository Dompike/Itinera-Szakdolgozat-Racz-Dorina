import { apiFetch } from './client.ts';
import type { TripDetailPacking } from './trips.ts';

type PackingResult = { packing: TripDetailPacking[] };

function packingPath(tripId: string) {
  return `/api/trips/${encodeURIComponent(tripId)}/packing`;
}

export function addPackingItem(tripId: string, label: string, groupCode: string) {
  return apiFetch<PackingResult>(packingPath(tripId), { method: 'POST', body: JSON.stringify({ label, groupCode }) });
}

export function suggestPackingItems(tripId: string) {
  return apiFetch<PackingResult & { added: number }>(`${packingPath(tripId)}/suggestions`, { method: 'POST' });
}

export function updatePackingItem(tripId: string, itemId: string, isPacked: boolean) {
  return apiFetch<PackingResult>(`${packingPath(tripId)}/${encodeURIComponent(itemId)}`, {
    method: 'PATCH', body: JSON.stringify({ isPacked }),
  });
}

export function deletePackingItem(tripId: string, itemId: string) {
  return apiFetch<PackingResult & { undoToken: string }>(`${packingPath(tripId)}/${encodeURIComponent(itemId)}`, { method: 'DELETE' });
}

export function restorePackingItem(tripId: string, undoToken: string) {
  return apiFetch<PackingResult>(`${packingPath(tripId)}/restore`, { method: 'POST', body: JSON.stringify({ undoToken }) });
}
