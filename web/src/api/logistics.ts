import type { DocumentFile } from './documents.ts';
import { apiFetch } from './client.ts';
import type { TripDetailStay, TripDetailTransport } from './trips.ts';

export type StayInput = Omit<TripDetailStay, 'id' | 'price'> & { price: number; addExpense: boolean; file?: DocumentFile };
export type TransportInput = Omit<TripDetailTransport, 'id' | 'cost'> & { cost: number; addExpense: boolean };
export type BookingType = 'stays' | 'transports';

function logisticsPath(tripId: string) {
  return `/api/trips/${encodeURIComponent(tripId)}/logistics`;
}

export function saveBooking(
  tripId: string,
  type: BookingType,
  id: string | undefined,
  input: StayInput | TransportInput,
) {
  const path = `${logisticsPath(tripId)}/${type}`;
  return apiFetch<void>(id ? `${path}/${encodeURIComponent(id)}` : path, {
    method: id ? 'PATCH' : 'POST',
    body: JSON.stringify(input),
  });
}

export function deleteBooking(tripId: string, type: BookingType, id: string) {
  return apiFetch<void>(`${logisticsPath(tripId)}/${type}/${encodeURIComponent(id)}`, { method: 'DELETE' });
}

export function saveTravelNotes(tripId: string, notes: string | null) {
  return apiFetch<void>(`${logisticsPath(tripId)}/notes`, { method: 'PATCH', body: JSON.stringify({ notes }) });
}
