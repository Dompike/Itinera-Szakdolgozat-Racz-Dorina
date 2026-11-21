import type { PoolClient } from 'pg';

export type ExpenseShare = { participantId: string; amount: number; weight?: number };

export async function insertExpense(client: PoolClient, expense: {
  tripId: string;
  participantId: string;
  userId: string;
  title: string;
  category: string;
  amount: number;
  note: string | null;
  expenseDate?: string;
  stayId?: string;
  transportId?: string;
  splitMethod?: 'equal' | 'exact' | 'ratio';
  shares?: ExpenseShare[];
}) {
  await client.query(
    `WITH inserted AS (
       INSERT INTO expenses (trip_id, title, category, amount, expense_date, note, paid_by, stay_id, transport_id, created_by, split_method)
       VALUES ($1,$2,$3,$4,COALESCE($5::date, CURRENT_DATE),$6,$7,$8,$9,$10,$11)
       RETURNING id, trip_id
     )
     INSERT INTO expense_shares (expense_id, trip_id, participant_id, share_amount, ratio_weight)
     SELECT inserted.id, inserted.trip_id, share.participant_id, share.amount, share.weight
     FROM inserted CROSS JOIN unnest($12::uuid[], $13::numeric[], $14::integer[]) AS share(participant_id, amount, weight)`,
    [expense.tripId, expense.title, expense.category, expense.amount, expense.expenseDate ?? null,
     expense.note, expense.participantId, expense.stayId ?? null, expense.transportId ?? null, expense.userId,
     expense.splitMethod ?? 'equal', expense.shares?.map((share) => share.participantId) ?? [expense.participantId],
     expense.shares?.map((share) => share.amount) ?? [expense.amount],
     expense.shares?.map((share) => share.weight ?? null) ?? [null]],
  );
}
