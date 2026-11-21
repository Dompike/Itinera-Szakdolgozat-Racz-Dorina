import type { GeneratedItinerary, ItineraryRequest } from '../api/itineraries.ts';
import type { TripDetailActivity } from '../api/trips.ts';
import { TRAVEL_STYLES } from './formData.js';

export function createPlan(result: GeneratedItinerary, request: ItineraryRequest) {
  const { name, destination, destinationSlug, country, startDate, endDate, travelers, currency, style } = result;
  const trip = {
    name, destination, destinationSlug, country, startDate, endDate, travelers, currency,
    type: TRAVEL_STYLES[style].tripType,
    dayTitles: Object.fromEntries(result.days.map(({ title }, index) => [index + 1, title])),
    activities: result.days.flatMap<TripDetailActivity>(({ activities }, day) => activities.map((activity, order) => ({
      ...activity, id: crypto.randomUUID(), dayNumber: day + 1, sortOrder: order, isAi: true,
    }))),
  };
  const plan = {
    trip, request, summary: result.summary,
    input: { budget: result.budget, style, pace: result.pace, interests: result.interests },
    baseEstimate: result.estimatedBudget,
  };
  return { ...plan, estimate: estimatePlan(result.days.length, plan.baseEstimate, trip.activities) };
}

export type Plan = ReturnType<typeof createPlan>;

function estimatePlan(dayCount: number, amounts: GeneratedItinerary['estimatedBudget'], activities: TripDetailActivity[]) {
  const { stay, foodAllowance, local, travel } = amounts;
  const nights = dayCount - 1;
  const [food, tickets] = activities.reduce<[number, number]>((totals, activity) => {
    totals[activity.category === 'food' ? 0 : 1] += Math.round(Number(activity.cost) * 100);
    return totals;
  }, [Math.round(foodAllowance * 100), 0]);
  const rows = [
    { key: 'stay', label: `Szállás (${nights} éj)`, icon: 'bed', amount: stay },
    { key: 'food', label: 'Étkezés', icon: 'utensils', amount: food / 100 },
    { key: 'tickets', label: 'Programok és belépők', icon: 'ticket', amount: tickets / 100 },
    { key: 'local', label: 'Helyi közlekedés', icon: 'bus', amount: local },
    { key: 'travel', label: 'Odajutás és hazautazás', icon: 'plane', amount: travel },
  ] as const;
  return { rows, total: rows.reduce((total, { amount }) => total + Math.round(amount * 100), 0) / 100 };
}

export function updatePlanActivities(plan: Plan, activities: TripDetailActivity[]): Plan {
  return { ...plan, trip: { ...plan.trip, activities }, estimate: estimatePlan(Object.keys(plan.trip.dayTitles).length, plan.baseEstimate, activities) };
}
