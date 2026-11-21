import { randomBytes } from 'node:crypto';
import { Router, type Request, type Response } from 'express';
import { z } from 'zod';
import { pool } from '../db.ts';
import { HttpError } from '../http-error.ts';
import { currentUserId, requireAuth } from '../middleware/auth.ts';
import { parseBody } from '../validation.ts';

export const tripSharingRouter = Router({ mergeParams: true });
export const sharedTripsRouter = Router();

for (const router of [tripSharingRouter, sharedTripsRouter]) {
  router.use((_req, res, next) => {
    res.set('Cache-Control', 'no-store').set('X-Robots-Tag', 'noindex, nofollow');
    next();
  });
}

const settings = z.object({
  notes: z.boolean(), stays: z.boolean(), budget: z.boolean(), budgetLimit: z.boolean().optional(),
  expiry: z.enum(['never', '7', '30']),
}).strict();

const ownerFields = `CASE WHEN share_active THEN share_token END AS token,
  jsonb_build_object('notes', share_notes, 'stays', share_stays, 'budget', share_budget, 'budgetLimit', share_budget_limit) AS options,
  COALESCE(share_expiry_days::text, 'never') AS expiry, share_expires_at AS "expiresAt"`;

function ownerParams(req: Request, res: Response) {
  const id = z.uuid().safeParse(req.params.tripId);
  if (!id.success) throw new HttpError(404, 'Az utazás nem található.');
  return [id.data, currentUserId(res)];
}

tripSharingRouter.get('/', async (req, res) => {
  const { rows } = await pool.query(`SELECT ${ownerFields} FROM trips WHERE id = $1 AND owner_id = $2`, ownerParams(req, res));
  if (!rows[0]) throw new HttpError(404, 'Az utazás nem található.');
  res.json(rows[0]);
});

tripSharingRouter.put('/', async (req, res) => {
  const input = parseBody(settings, req.body);
  const days = input.expiry === 'never' ? null : Number(input.expiry);
  const { rows } = await pool.query(
    `UPDATE trips SET
       share_token = CASE WHEN share_active THEN share_token ELSE $3 END,
       share_expires_at = CASE
         WHEN NOT share_active OR share_expiry_days IS DISTINCT FROM $7::integer
         THEN CASE WHEN $7::integer IS NOT NULL THEN now() + make_interval(days => $7) END
         ELSE share_expires_at END,
       share_active = true, share_notes = $4, share_stays = $5,
       share_budget = $6, share_expiry_days = $7,
       share_budget_limit = COALESCE($8, share_budget_limit)
     WHERE id = $1 AND owner_id = $2 RETURNING ${ownerFields}`,
    [...ownerParams(req, res), randomBytes(32).toString('base64url'), input.notes, input.stays, input.budget, days, input.budgetLimit ?? null],
  );
  if (!rows[0]) throw new HttpError(404, 'Az utazás nem található.');
  res.json(rows[0]);
});

tripSharingRouter.delete('/', async (req, res) => {
  const { rows } = await pool.query(
    `UPDATE trips SET share_active = false, share_expires_at = NULL
     WHERE id = $1 AND owner_id = $2 RETURNING ${ownerFields}`, ownerParams(req, res),
  );
  if (!rows[0]) throw new HttpError(404, 'Az utazás nem található.');
  res.json(rows[0]);
});

const shareStatus = `CASE WHEN NOT t.share_active THEN 'private'
  WHEN t.share_expires_at <= now() THEN 'expired' ELSE 'ready' END`;

function shareToken(req: Request) {
  const token = req.params.token;
  if (typeof token !== 'string' || !/^[A-Za-z0-9_-]{43}$/.test(token)) {
    throw new HttpError(404, 'Az útiterv nem található.');
  }
  return token;
}

function requireAvailable(status?: string) {
  if (status === 'ready') return;
  if (status === 'private') throw new HttpError(403, 'Ez az útiterv privát.');
  if (status === 'expired') throw new HttpError(410, 'A megosztás lejárt.');
  throw new HttpError(404, 'Az útiterv nem található.');
}

// A foglalási adat a szabad szövegbe bemásolva is előfordulhat.
function redactText(text: string | null, refs: string[]) {
  for (const ref of refs) text = text?.replaceAll(ref, '•') ?? null;
  return text;
}

sharedTripsRouter.get('/:token', async (req, res) => {
  const { rows } = await pool.query(
    `WITH source AS (
       SELECT t.*, ${shareStatus} AS status FROM trips t WHERE t.share_token = $1
     )
     SELECT t.status, CASE WHEN t.status = 'ready' THEN jsonb_build_object(
       'title', t.name, 'destination', t.destination_name, 'country', t.country,
       'start', t.start_date, 'end', t.end_date, 'travelers', t.travelers,
       'summary', t.description, 'currency', t.currency, 'style', tt.label,
       'owner', jsonb_build_object('name', COALESCE(NULLIF(u.first_name, ''), 'Egy utazó')),
       'imageRef', d.image_ref, 'imgAlt', d.image_alt,
       'share', jsonb_build_object('notes', t.share_notes, 'stays', t.share_stays, 'budget', t.share_budget),
       'days', (
         SELECT jsonb_agg(jsonb_build_object('date', t.start_date + (day.num - 1),
           'title', td.title, 'items', COALESCE((
             SELECT jsonb_agg(jsonb_strip_nulls(jsonb_build_object(
               'id', a.id, 't', to_char(a.start_time, 'HH24:MI'), 'title', a.title,
               'place', a.location, 'cat', a.category,
               'note', CASE WHEN t.share_notes THEN a.note END,
               'cost', CASE WHEN t.share_budget THEN a.cost END
             )) ORDER BY a.start_time, a.sort_order, a.id)
             FROM activities a WHERE a.trip_id = t.id AND a.day_number = day.num
           ), '[]'::jsonb)) ORDER BY day.num)
         FROM generate_series(1, t.end_date - t.start_date + 1) day(num)
         LEFT JOIN trip_days td ON td.trip_id = t.id AND td.day_number = day.num
       ),
       'stays', CASE WHEN t.share_stays THEN (
         SELECT jsonb_agg(jsonb_build_object('icon', entry.icon, 'name', entry.name, 'detail', entry.detail)
                          ORDER BY entry.sort_date, entry.id)
         FROM (
           SELECT s.id, s.check_in::timestamp AS sort_date, 'bed' AS icon, s.name,
                  to_char(s.check_in, 'MM.DD.') || ' – ' || to_char(s.check_out, 'MM.DD.') AS detail
           FROM stays s WHERE s.trip_id = t.id
           UNION ALL
           SELECT r.id, r.depart_at, k.icon, r.from_place || ' → ' || r.to_place,
                  concat_ws(' → ', to_char(r.depart_at, 'MM.DD. HH24:MI'), to_char(r.arrive_at, 'MM.DD. HH24:MI'))
           FROM transports r JOIN transport_types k ON k.code = r.transport_type WHERE r.trip_id = t.id
         ) entry
       ) END,
       'budgetLimit', CASE WHEN t.share_budget_limit THEN t.budget END,
       'budget', CASE WHEN t.share_budget THEN (
         SELECT jsonb_build_object('categories', COALESCE(jsonb_agg(
           jsonb_build_object('label', total.label, 'icon', total.icon, 'amount', total.amount) ORDER BY total.label), '[]'::jsonb))
         FROM (
           SELECT k.label, k.icon, sum(e.amount) AS amount
           FROM expenses e JOIN expense_categories k ON k.code = e.category
           WHERE e.trip_id = t.id GROUP BY k.label, k.icon
         ) total
       ) END
     ) END AS trip,
     CASE WHEN t.status = 'ready' THEN ARRAY(
       SELECT booking_ref FROM stays WHERE trip_id = t.id AND btrim(booking_ref) <> ''
       UNION SELECT booking_ref FROM transports WHERE trip_id = t.id AND btrim(booking_ref) <> ''
       UNION SELECT booking_ref FROM trip_documents WHERE trip_id = t.id AND btrim(booking_ref) <> ''
       ORDER BY booking_ref
     ) END AS refs
     FROM source t JOIN users u ON u.id = t.owner_id
     JOIN trip_types tt ON tt.code = t.trip_type
     LEFT JOIN destinations d ON d.id = t.destination_id`,
    [shareToken(req)],
  );

  const result = rows[0];
  requireAvailable(result?.status);
  const { trip, refs } = result;
  const clean = (text: string | null) => redactText(text, refs);
  trip.title = clean(trip.title);
  trip.destination = clean(trip.destination);
  trip.country = clean(trip.country);
  trip.summary = clean(trip.summary);
  trip.imgAlt = clean(trip.imgAlt);
  trip.owner.name = clean(trip.owner.name);
  for (const day of trip.days) {
    day.title = clean(day.title);
    for (const item of day.items) {
      item.title = clean(item.title);
      item.place = clean(item.place);
      if (item.note) item.note = clean(item.note);
    }
  }
  for (const entry of trip.stays ?? []) entry.name = clean(entry.name);
  res.json({ trip });
});

sharedTripsRouter.post('/:token/copy', requireAuth, async (req, res) => {
  const token = shareToken(req);
  const client = await pool.connect();
  try {
    await client.query('BEGIN ISOLATION LEVEL REPEATABLE READ');
    const { rows } = await client.query(
      `SELECT id, name, destination_name, country, description, ${shareStatus} AS status,
          ARRAY(
            SELECT booking_ref FROM stays WHERE trip_id = t.id AND btrim(booking_ref) <> ''
            UNION SELECT booking_ref FROM transports WHERE trip_id = t.id AND btrim(booking_ref) <> ''
            UNION SELECT booking_ref FROM trip_documents WHERE trip_id = t.id AND btrim(booking_ref) <> ''
            ORDER BY booking_ref
          ) AS refs
       FROM trips t WHERE share_token = $1 FOR SHARE`, [token],
    );
    requireAvailable(rows[0]?.status);
    const source = rows[0];
    const { id, refs } = source;
    const copy = await client.query(
      `INSERT INTO trips (owner_id, name, destination_name, country, destination_id, trip_type,
                          start_date, end_date, travelers, currency, description)
       SELECT $2, $3, $4, $5, destination_id, trip_type, start_date, end_date, travelers, currency, $6
       FROM trips WHERE id = $1 RETURNING id`,
      [id, currentUserId(res), redactText(source.name, refs), redactText(source.destination_name, refs),
       redactText(source.country, refs), redactText(source.description, refs)],
    );
    const tripId = copy.rows[0].id;
    const days = await client.query('SELECT day_number, title FROM trip_days WHERE trip_id = $1', [id]);
    for (const day of days.rows) {
      await client.query('INSERT INTO trip_days VALUES ($1, $2, $3)', [tripId, day.day_number, redactText(day.title, refs)]);
    }
    const activities = await client.query(
      `SELECT a.day_number, a.start_time, a.duration_min, a.sort_order, a.title, a.location, a.category,
              CASE WHEN t.share_budget THEN a.cost ELSE 0 END AS cost,
              CASE WHEN t.share_notes THEN a.note END AS note
       FROM activities a JOIN trips t ON t.id = a.trip_id WHERE t.id = $1`, [id],
    );
    for (const a of activities.rows) {
      await client.query(
        `INSERT INTO activities (trip_id, day_number, start_time, duration_min, sort_order, title, location, category, cost, note)
         VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10)`,
        [tripId, a.day_number, a.start_time, a.duration_min, a.sort_order,
         redactText(a.title, refs), redactText(a.location, refs), a.category, a.cost, redactText(a.note, refs)],
      );
    }
    const stays = await client.query(
      `SELECT s.name, s.check_in, s.check_out FROM stays s JOIN trips t ON t.id = s.trip_id
       WHERE t.id = $1 AND t.share_stays`, [id],
    );
    for (const s of stays.rows) {
      await client.query('INSERT INTO stays (trip_id, name, check_in, check_out) VALUES ($1,$2,$3,$4)',
        [tripId, redactText(s.name, refs), s.check_in, s.check_out]);
    }
    const transports = await client.query(
      `SELECT r.transport_type, r.scope, r.from_place, r.to_place, r.depart_at::text, r.arrive_at::text
       FROM transports r JOIN trips t ON t.id = r.trip_id WHERE t.id = $1 AND t.share_stays`, [id],
    );
    for (const r of transports.rows) {
      await client.query(
        `INSERT INTO transports (trip_id, transport_type, scope, from_place, to_place, depart_at, arrive_at)
         VALUES ($1,$2,$3,$4,$5,$6,$7)`,
        [tripId, r.transport_type, r.scope, redactText(r.from_place, refs), redactText(r.to_place, refs), r.depart_at, r.arrive_at],
      );
    }
    await client.query('COMMIT');
    res.status(201).json({ tripId });
  } catch (error) {
    await client.query('ROLLBACK');
    throw error;
  } finally {
    client.release();
  }
});
