import type { Request, Response } from 'express';
import type { PoolClient } from 'pg';
import { z } from 'zod';
import { pool } from '../db.ts';
import { HttpError } from '../http-error.ts';
import { currentUserId } from '../middleware/auth.ts';

export async function withTripEditor<T>(
  req: Request,
  res: Response,
  mutate: (client: PoolClient, tripId: string, days: number, participantId: string, role: 'owner' | 'editor') => Promise<T>,
) {
  const id = z.uuid().safeParse(req.params.tripId);
  if (!id.success) throw new HttpError(404, 'Az utazás nem található.');
  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    const { rows } = await client.query<{ days: number; participant_id: string; role: 'owner' | 'editor' }>(
      `SELECT t.end_date - t.start_date + 1 AS days, a.participant_id, a.role
       FROM trips t JOIN user_trip_access a ON a.trip_id = t.id
       WHERE t.id = $1 AND a.user_id = $2 AND a.role IN ('owner', 'editor')
       FOR UPDATE OF t`,
      [id.data, currentUserId(res)],
    );
    if (!rows[0]) throw new HttpError(404, 'Az utazás nem található vagy nincs szerkesztési jogosultságod.');
    const result = await mutate(client, id.data, rows[0].days, rows[0].participant_id, rows[0].role);
    await client.query('COMMIT');
    return result;
  } catch (error) {
    await client.query('ROLLBACK');
    throw error;
  } finally {
    client.release();
  }
}
