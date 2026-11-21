import { apiFetch } from './client.ts';
import type { ActivityInput } from './trips.ts';

export type TravelStyle = 'relax' | 'culture' | 'food' | 'adventure' | 'romantic';
export type TravelPace = 'relaxed' | 'balanced' | 'intense';

type Preferences = {
  travelers: number;
  style: TravelStyle;
  pace: TravelPace;
  interests: string[];
};

export type ItineraryRequest = {
  prompt: string;
  destinationSlug?: string | null;
  destination: string | null;
  startDate: string | null;
  endDate: string | null;
  travelers: number | null;
  budget: number | null;
  currency: string;
  style: TravelStyle | null;
  pace: TravelPace | null;
  interests: string[] | null;
  defaults: Preferences;
};

export type GeneratedItinerary = Preferences & {
  name: string;
  destinationSlug: string;
  destination: string;
  country: string | null;
  startDate: string;
  endDate: string;
  budget: number | null;
  currency: string;
  summary: string;
  days: { title: string; activities: Omit<ActivityInput, 'dayNumber'>[] }[];
  estimatedBudget: { stay: number; foodAllowance: number; local: number; travel: number };
};

export function requestItinerary(input: ItineraryRequest, signal: AbortSignal) {
  return apiFetch<{ plan: GeneratedItinerary }>('/api/itineraries/generate', {
    method: 'POST',
    body: JSON.stringify(input),
    signal,
  }).then(({ plan }) => plan);
}
