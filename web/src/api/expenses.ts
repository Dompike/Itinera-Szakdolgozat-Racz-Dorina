import { apiFetch } from './client.ts';
import type { ExpenseShare, TripDetailExpense, TripParticipant } from './trips.ts';

export type ExpenseDistribution = {
  paidById: string;
  allocation: { method: 'equal'; participantIds: string[] } | { method: 'exact'; shares: ExpenseShare[] }
    | { method: 'ratio'; shares: { participantId: string; weight: number }[] };
};

export type ExpenseInput = Pick<TripDetailExpense, 'title' | 'category' | 'expenseDate' | 'note'> & { amount: number; distribution: ExpenseDistribution };

function expensePath(tripId: string, expenseId?: string) {
  const path = `/api/trips/${encodeURIComponent(tripId)}/expenses`;
  return expenseId ? `${path}/${encodeURIComponent(expenseId)}` : path;
}

export function saveExpense(tripId: string, expenseId: string | undefined, input: ExpenseInput) {
  return apiFetch<void>(expensePath(tripId, expenseId), {
    method: expenseId ? 'PATCH' : 'POST',
    body: JSON.stringify(input),
  });
}

export function deleteExpense(tripId: string, expenseId: string) {
  return apiFetch<void>(expensePath(tripId, expenseId), { method: 'DELETE' });
}

export function addCostParticipant(tripId: string, name: string) {
  return apiFetch<{ participant: TripParticipant }>(`/api/trips/${encodeURIComponent(tripId)}/cost-participants`, {
    method: 'POST',
    body: JSON.stringify({ name }),
  }).then(({ participant }) => participant);
}
