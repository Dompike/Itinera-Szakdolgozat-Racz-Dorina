import { Router, type Request } from 'express';
import { z } from 'zod';
import { withTripEditor } from './trip-editor.ts';
import { HttpError } from '../http-error.ts';
import { currentUserId } from '../middleware/auth.ts';
import { parseBody } from '../validation.ts';

export const activitiesRouter = Router({ mergeParams: true });

const dayNumber = z.number().int().min(1).max(32767);
export const activityInput = z.object({
  dayNumber,
  title: z.string().trim().min(1).max(100),
  location: z.string().trim().min(1).max(150),
  startTime: z.iso.time(),
  durationMin: z.number().int().min(15).max(1440),
  category: z.enum(['sight', 'culture', 'food', 'rest', 'transport', 'nature', 'shopping']),
  cost: z.number().min(0).max(9999999999.99),
  note: z.string().trim().max(240).nullable(),
}).strict();

const orderInput = z.object({
  dayNumber,
  ids: z.array(z.uuid()).min(2).max(32768),
}).strict();

function checkDay(day: number, days: number) {
  if (day > days) throw new HttpError(400, 'A kiválasztott nap kívül esik az utazáson.');
}

function activityId(req: Request) {
  const id = z.uuid().safeParse(req.params.activityId);
  if (!id.success) throw new HttpError(404, 'A program nem található.');
  return id.data;
}

activitiesRouter.post('/', async (req, res) => {
  const input = parseBody(activityInput, req.body);
  await withTripEditor(req, res, async (client, tripId, days) => {
    checkDay(input.dayNumber, days);
    await client.query(
      `INSERT INTO activities (trip_id, day_number, start_time, duration_min, title, location, category, cost, note, created_by, sort_order)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,
         (SELECT LEAST(COALESCE(MAX(sort_order), -1) + 1, 32767) FROM activities WHERE trip_id=$1 AND day_number=$2))`,
      [tripId, input.dayNumber, input.startTime, input.durationMin, input.title, input.location,
       input.category, input.cost, input.note, currentUserId(res)],
    );
  });
  res.status(204).end();
});

activitiesRouter.patch('/order', async (req, res) => {
  const input = parseBody(orderInput, req.body);
  await withTripEditor(req, res, async (client, tripId, days) => {
    checkDay(input.dayNumber, days);
    const { rows } = await client.query<{ id: string; time: string }>(
      `SELECT id, start_time::text AS time FROM activities
       WHERE trip_id=$1 AND day_number=$2 ORDER BY start_time, sort_order, id`,
      [tripId, input.dayNumber],
    );
    const currentIds = new Set(rows.map(({ id }) => id));
    if (rows.length !== input.ids.length || new Set(input.ids).size !== rows.length ||
        input.ids.some((id) => !currentIds.has(id))) {
      throw new HttpError(409, 'A napi programlista időközben megváltozott. A lista frissült.');
    }
    await client.query(
      `UPDATE activities a SET start_time = slots.start_time, sort_order = slots.position - 1
       FROM unnest($1::uuid[], $2::time[]) WITH ORDINALITY AS slots(id, start_time, position)
       WHERE a.id = slots.id AND a.trip_id = $3`,
      [input.ids, rows.map(({ time }) => time), tripId],
    );
  });
  res.status(204).end();
});

activitiesRouter.patch('/:activityId', async (req, res) => {
  const id = activityId(req);
  const input = parseBody(activityInput, req.body);
  await withTripEditor(req, res, async (client, tripId, days) => {
    checkDay(input.dayNumber, days);
    const { rowCount } = await client.query(
      `UPDATE activities SET day_number=$3, start_time=$4, duration_min=$5,
        title=$6, location=$7::text, category=$8, cost=$9, note=$10,
        latitude=CASE WHEN location=$7::text THEN latitude END,
        longitude=CASE WHEN location=$7::text THEN longitude END
       WHERE id=$1 AND trip_id=$2`,
      [id, tripId, input.dayNumber, input.startTime, input.durationMin, input.title,
       input.location, input.category, input.cost, input.note],
    );
    if (!rowCount) throw new HttpError(404, 'A program nem található.');
  });
  res.status(204).end();
});

activitiesRouter.delete('/:activityId', async (req, res) => {
  const id = activityId(req);
  await withTripEditor(req, res, async (client, tripId) => {
    const { rowCount } = await client.query('DELETE FROM activities WHERE id=$1 AND trip_id=$2', [id, tripId]);
    if (!rowCount) throw new HttpError(404, 'A program nem található.');
  });
  res.status(204).end();
});
