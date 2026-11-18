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
};

export function getTrips(): Promise<Trip[]> {
  return apiFetch<{ trips: Trip[] }>('/api/trips').then(({ trips }) => trips);
}
