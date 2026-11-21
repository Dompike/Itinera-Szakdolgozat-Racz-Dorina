import type { PoolClient } from 'pg';
import { Router } from 'express';
import { z } from 'zod';
import { HttpError } from '../http-error.ts';
import { currentUserId } from '../middleware/auth.ts';
import { parseBody } from '../validation.ts';
import { insertExpense, type ExpenseShare } from './expense-store.ts';
import { withTripEditor } from './trip-editor.ts';

export const expensesRouter = Router({ mergeParams: true });

const cents = (amount: number) => Math.round(amount * 100);
const shareAmount = z.number().min(0).max(9999999999.99).multipleOf(0.01);
const allocations = z.discriminatedUnion('method', [
  z.object({ method: z.literal('equal'), participantIds: z.array(z.uuid()).min(1).max(100) }).strict(),
  z.object({ method: z.literal('ratio'), shares: z.array(z.object({
    participantId: z.uuid(), weight: z.number().int().min(1).max(1000000),
  }).strict()).min(1).max(100) }).strict(),
  z.object({ method: z.literal('exact'), shares: z.array(z.object({
    participantId: z.uuid(), amount: shareAmount,
  }).strict()).min(1).max(100) }).strict(),
]);
const distribution = z.object({ paidById: z.uuid(), allocation: allocations }).strict();

const expenseInput = z.object({
  title: z.string().trim().min(1).max(100),
  category: z.enum(['stay', 'transport', 'food', 'tickets', 'shopping', 'other']),
  amount: z.number().min(0.01).max(9999999999.99).multipleOf(0.01),
  expenseDate: z.iso.date(),
  note: z.string().trim().max(240).nullable(),
  distribution: distribution.optional(),
}).strict();

async function resolveDistribution(client: PoolClient, tripId: string, amount: number, input: z.infer<typeof distribution>) {
  const { paidById, allocation } = input;
  const ids = allocation.method === 'equal' ? allocation.participantIds : allocation.shares.map((share) => share.participantId);
  if (new Set(ids).size !== ids.length) throw new HttpError(400, 'Egy utazó csak egyszer szerepelhet a felosztásban.');
  const participants = [...new Set([paidById, ...ids])];
  const { rowCount } = await client.query(
    `SELECT id FROM trip_participants WHERE trip_id=$1 AND id=ANY($2::uuid[])
       AND (role='guest' OR accepted_at IS NOT NULL) FOR KEY SHARE`,
    [tripId, participants],
  );
  if (rowCount !== participants.length) throw new HttpError(400, 'Csak az utazás résztvevői választhatók.');
  const total = cents(amount);
  let shares: ExpenseShare[];
  if (allocation.method === 'exact') {
    shares = allocation.shares;
    if (shares.reduce((sum, share) => sum + cents(share.amount), 0) !== total) {
      throw new HttpError(400, 'Az egyedi összegeknek együtt ki kell adniuk a kiadás teljes összegét.');
    }
  } else if (allocation.method === 'ratio') {
    const sum = allocation.shares.reduce((value, share) => value + BigInt(share.weight), 0n);
    let cumulative = 0n;
    let assigned = 0n;
    shares = [...allocation.shares].sort((a, b) => a.participantId < b.participantId ? -1 : Number(a.participantId > b.participantId))
      .map(({ participantId, weight }) => {
        cumulative += BigInt(weight);
        const next = (BigInt(total) * cumulative * 2n + sum) / (sum * 2n);
        const amount = Number(next - assigned) / 100;
        assigned = next;
        return { participantId, amount, weight };
      });
  } else {
    const base = Math.floor(total / ids.length);
    const remainder = total % ids.length;
    shares = ids.slice().sort().map((participantId, index) => ({
      participantId, amount: (base + (index < remainder ? 1 : 0)) / 100,
    }));
  }
  return { paidById, splitMethod: allocation.method, shares };
}

function expenseId(value: unknown) {
  const id = z.uuid().safeParse(value);
  if (!id.success) throw new HttpError(404, 'A kiadás nem található.');
  return id.data;
}

expensesRouter.post('/', async (req, res) => {
  const input = parseBody(expenseInput, req.body);
  await withTripEditor(req, res, async (client, tripId, _days, participantId) => {
    const resolved = input.distribution && await resolveDistribution(client, tripId, input.amount, input.distribution);
    await insertExpense(client, {
      ...input, tripId, participantId: resolved?.paidById ?? participantId,
      splitMethod: resolved?.splitMethod, shares: resolved?.shares, userId: currentUserId(res),
    });
  });
  res.status(204).end();
});

expensesRouter.patch('/:expenseId', async (req, res) => {
  const id = expenseId(req.params.expenseId);
  const input = parseBody(expenseInput, req.body);
  await withTripEditor(req, res, async (client, tripId) => {
    const { rows } = await client.query<{ amount: number; split_method: 'equal' | 'exact' | 'ratio' }>(
      'SELECT amount, split_method FROM expenses WHERE trip_id=$1 AND id=$2 FOR UPDATE', [tripId, id],
    );
    const previous = rows[0];
    if (!previous) throw new HttpError(404, 'A kiadás nem található.');
    const resolved = input.distribution && await resolveDistribution(client, tripId, input.amount, input.distribution);
    await client.query(
      `UPDATE expenses SET title=$3, category=$4, amount=$5, expense_date=$6, note=$7,
          paid_by=COALESCE($8::uuid, paid_by), split_method=COALESCE($9::varchar, split_method)
       WHERE trip_id=$1 AND id=$2`,
      [tripId, id, input.title, input.category, input.amount, input.expenseDate, input.note,
       resolved?.paidById ?? null, resolved?.splitMethod ?? null],
    );
    if (resolved) {
      await client.query('DELETE FROM expense_shares WHERE trip_id=$1 AND expense_id=$2', [tripId, id]);
      await client.query(
        `INSERT INTO expense_shares (trip_id, expense_id, participant_id, share_amount, ratio_weight)
         SELECT $1, $2, participant_id, amount, weight
         FROM unnest($3::uuid[], $4::numeric[], $5::integer[]) AS split(participant_id, amount, weight)`,
        [tripId, id, resolved.shares.map((share) => share.participantId), resolved.shares.map((share) => share.amount),
         resolved.shares.map((share) => share.weight ?? null)],
      );
      return;
    }
    if (previous.amount === input.amount) return;

    // A kerekített részösszegek különbsége pontosan az új összegre adódik össze.
    // A sorrend állandó, így az utolsó fillér elosztása is megismételhető.
    await client.query(
      `WITH shares AS (
         SELECT participant_id, share_amount, ratio_weight,
                SUM(ratio_weight) OVER (ORDER BY participant_id) AS running_weight,
                SUM(ratio_weight) OVER () AS total_weight, COUNT(*) OVER () AS participant_count,
                SUM(share_amount) OVER (ORDER BY participant_id) AS running_amount,
                ROW_NUMBER() OVER (ORDER BY participant_id) AS position
         FROM expense_shares WHERE trip_id=$1 AND expense_id=$2
       )
       UPDATE expense_shares s
          SET share_amount = CASE
            WHEN $5 = 'equal' THEN ROUND(shares.position * $4::numeric / shares.participant_count, 2)
               - ROUND((shares.position - 1) * $4::numeric / shares.participant_count, 2)
            WHEN $5 = 'ratio' THEN ROUND(shares.running_weight * $4::numeric / shares.total_weight, 2)
               - ROUND((shares.running_weight - shares.ratio_weight) * $4::numeric / shares.total_weight, 2)
            WHEN $3::numeric = 0 THEN CASE WHEN shares.position = 1 THEN $4::numeric ELSE 0 END
            ELSE ROUND(shares.running_amount * $4::numeric / $3::numeric, 2)
               - ROUND((shares.running_amount - shares.share_amount) * $4::numeric / $3::numeric, 2)
          END
       FROM shares
       WHERE s.trip_id=$1 AND s.expense_id=$2 AND s.participant_id=shares.participant_id`,
      [tripId, id, previous.amount, input.amount, previous.split_method],
    );
  });
  res.status(204).end();
});

expensesRouter.delete('/:expenseId', async (req, res) => {
  const id = expenseId(req.params.expenseId);
  await withTripEditor(req, res, async (client, tripId) => {
    const { rowCount } = await client.query('DELETE FROM expenses WHERE trip_id=$1 AND id=$2', [tripId, id]);
    if (!rowCount) throw new HttpError(404, 'A kiadás nem található.');
  });
  res.status(204).end();
});
