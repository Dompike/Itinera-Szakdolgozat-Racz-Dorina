import { apiFetch } from './client.ts';

export type TripStatus = 'upcoming' | 'ongoing' | 'completed';

export type Trip = {
  id: string;
  name: string;
  destinationName: string;
  country: string | null;
  imageRef: string | null;
  tripType: string;
  startDate: string;
  endDate: string;
  dayCount: number;
  status: TripStatus;
  travelers: number;
  budget: string | number;
  currency: string;
  totalSpent: string | number;
  budgetHuf: string | number;
  totalSpentHuf: string | number;
  source: 'manual' | 'ai';
  role: string;
  favorite: boolean;
};

export function getTrips(): Promise<Trip[]> {
  return apiFetch<{ trips: Trip[] }>('/api/trips').then(({ trips }) => trips);
}

export type TripCreate = {
  name: string;
  destinationSlug?: string;
  destinationName: string;
  country?: string | null;
  tripType: string;
  startDate: string;
  endDate: string;
  travelers: number;
  budget: number;
  currency: string;
  description?: string | null;
};

export function createTrip(trip: TripCreate): Promise<{ tripId: string }> {
  return apiFetch<{ tripId: string }>('/api/trips', {
    method: 'POST',
    body: JSON.stringify(trip),
  });
}

export function saveGeneratedTrip(trip: TripCreate & {
  days: { title: string; activities: (ActivityInput & { isAi: boolean })[] }[];
}): Promise<{ tripId: string }> {
  return apiFetch<{ tripId: string }>('/api/trips/generated', {
    method: 'POST',
    body: JSON.stringify(trip),
  });
}

export function updateTrip(id: string, trip: TripCreate): Promise<void> {
  return apiFetch<void>(`/api/trips/${encodeURIComponent(id)}`, {
    method: 'PATCH',
    body: JSON.stringify(trip),
  });
}

export function setTripFavorite(id: string, favorite: boolean): Promise<void> {
  return favorite
    ? apiFetch<void>(`/api/trips/${encodeURIComponent(id)}/favorite`, { method: 'PUT' })
    : apiFetch<void>(`/api/trips/${encodeURIComponent(id)}/favorite`, { method: 'DELETE' });
}

export function deleteTrip(id: string): Promise<void> {
  return apiFetch<void>(`/api/trips/${encodeURIComponent(id)}`, { method: 'DELETE' });
}

export type TripDetailActivity = {
  id: string;
  dayNumber: number;
  startTime: string;
  durationMin: number;
  sortOrder: number;
  title: string;
  location: string;
  category: string;
  cost: string | number;
  note: string | null;
  isAi: boolean;
};

export type TripDetailStay = {
  id: string;
  name: string;
  address: string | null;
  checkIn: string;
  checkOut: string;
  bookingRef: string | null;
  price: string | number;
  notes: string | null;
};

export type TripDetailTransport = {
  id: string;
  transportType: string;
  scope: 'journey' | 'local';
  fromPlace: string;
  toPlace: string;
  departAt: string;
  arriveAt: string | null;
  bookingRef: string | null;
  cost: string | number;
  notes: string | null;
};

export type TripDetailExpense = {
  id: string;
  title: string;
  category: string;
  amount: string | number;
  expenseDate: string;
  note: string | null;
  paidBy: string;
  paidById: string;
  splitMethod: 'equal' | 'exact' | 'ratio';
  shares: ExpenseShare[];
};

export type ExpenseShare = { participantId: string; amount: number; weight?: number };
export type TripParticipant = { id: string; displayName: string; role: string };

export type TripDetailPacking = {
  id: string;
  label: string;
  groupCode: string;
  isPacked: boolean;
  isAi: boolean;
  sortOrder: number;
};

export type TripCostLedger = {
  balances: { participantId: string; displayName: string; paid: number; share: number; balance: number }[];
  debts: { debtorId: string; creditorId: string; amount: number }[];
};

export type TripDetail = {
  trip: Trip & { description: string | null; notes: string | null };
  dayTitles: Record<string, string>;
  activities: TripDetailActivity[];
  stays: TripDetailStay[];
  transports: TripDetailTransport[];
  expenses: TripDetailExpense[];
  packing: TripDetailPacking[];
  participants: TripParticipant[];
  currentParticipantId: string;
  costLedger: TripCostLedger;
};

export function getTripDetail(id: string): Promise<TripDetail> {
  return apiFetch<TripDetail>(`/api/trips/${encodeURIComponent(id)}`);
}


export type ActivityInput = Pick<TripDetailActivity, 'dayNumber' | 'startTime' | 'durationMin' | 'title' | 'location' | 'category' | 'note'> & { cost: number };

export function saveActivity(tripId: string, activityId: string | undefined, input: ActivityInput) {
  const path = `/api/trips/${encodeURIComponent(tripId)}/activities`;
  return apiFetch<void>(activityId ? `${path}/${encodeURIComponent(activityId)}` : path, {
    method: activityId ? 'PATCH' : 'POST',
    body: JSON.stringify(input),
  });
}

export function deleteActivity(tripId: string, activityId: string) {
  return apiFetch<void>(`/api/trips/${encodeURIComponent(tripId)}/activities/${encodeURIComponent(activityId)}`, {
    method: 'DELETE',
  });
}

export function reorderActivities(tripId: string, dayNumber: number, ids: string[]) {
  return apiFetch<void>(`/api/trips/${encodeURIComponent(tripId)}/activities/order`, {
    method: 'PATCH',
    body: JSON.stringify({ dayNumber, ids }),
  });
}
