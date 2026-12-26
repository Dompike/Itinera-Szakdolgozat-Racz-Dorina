import { Router } from 'express';
import type { PoolClient } from 'pg';
import { pool } from '../db.ts';
import { findCatalogDestination, requireCatalogDestination } from '../destination-catalog.ts';
import { currentUserId, requireAuth } from '../middleware/auth.ts';
import { z } from 'zod';
import { parseBody } from '../validation.ts';
import { HttpError } from '../http-error.ts';
import { withTripEditor } from './trip-editor.ts';
import { expensesRouter } from './expenses.ts';
import { documentsRouter } from './documents.ts';
import { logisticsRouter } from './logistics.ts';
import { activitiesRouter, activityInput } from './activities.ts';
import { tripMapRouter } from './trip-map.ts';
import { packingRouter, readPacking } from './packing.ts';

import { tripSharingRouter } from './sharing.ts';

export const tripsRouter = Router();

// Minden utazás-végpont bejelentkezést igényel
tripsRouter.use(requireAuth);
tripsRouter.use('/:tripId/share', tripSharingRouter);
tripsRouter.use('/:tripId/activities', activitiesRouter);
tripsRouter.use('/:tripId/map', tripMapRouter);
tripsRouter.use('/:tripId/documents', documentsRouter);
tripsRouter.use('/:tripId/logistics', logisticsRouter);
tripsRouter.use('/:tripId/expenses', expensesRouter);
tripsRouter.use('/:tripId/packing', packingRouter);

const tripCreateSchema = z.object({
  name: z.string().trim().min(1).max(80),
  destinationName: z.string().trim().min(1).max(80),
  destinationSlug: z.string().trim().min(1).max(40).optional(),
  country: z.string().trim().max(80).nullable().optional(),
  tripType: z.enum(['city', 'culture', 'beach', 'nature', 'food', 'romantic', 'family', 'business']).default('city'),
  startDate: z.iso.date(),
  endDate: z.iso.date(),
  travelers: z.number().int().min(1).max(20).default(1),
  budget: z.number().min(0).max(9999999999.99).default(0),
  currency: z.enum(['HUF', 'EUR', 'USD', 'GBP', 'CHF']).default('HUF'),
  description: z.string().trim().max(400).nullable().optional(),
}).strict();

// A katalógusban az úti cél nevét keressük. Az ország az azonos nevű
// helyek közötti választást segíti.
function destinationLookup(name: string, country: string) {
  return `FROM destinations candidate
    WHERE lower(btrim(candidate.name)) = lower(btrim(${name}))
    ORDER BY (lower(btrim(candidate.country)) IS NOT DISTINCT FROM lower(btrim(${country}))) DESC,
             candidate.slug
    LIMIT 1`;
}

const tripDestinationJoin = `
  LEFT JOIN destinations linked ON linked.id = o.destination_id
  LEFT JOIN LATERAL (
    SELECT candidate.image_ref, candidate.image_alt
    ${destinationLookup('o.destination_name', 'o.country')}
  ) matched ON true`;

// GET /api/trips – a felhasználó saját és vele megosztott utazásai.
// A user_trip_access nézet adja a hozzáférést, a trip_overview a
// származtatott adatokat (státusz, napok száma, elköltött összeg).
// Az oszlopneveket camelCase-re alakítjuk, ahogy a TypeScript-kliens várja.
tripsRouter.get('/', async (_req, res) => {
  const { rows } = await pool.query(
    `SELECT o.id,
            o.name,
            o.destination_name AS "destinationName",
            o.country,
            COALESCE(linked.image_ref, matched.image_ref) AS "imageRef",
            o.trip_type        AS "tripType",
            o.start_date       AS "startDate",
            o.end_date         AS "endDate",
            o.day_count        AS "dayCount",
            o.status,
            o.travelers,
            o.budget,
            o.currency,
            o.total_spent      AS "totalSpent",
            o.budget * COALESCE((
              SELECT er.rate_to_huf FROM exchange_rates er
               WHERE er.currency_code = o.currency
               ORDER BY er.valid_from DESC LIMIT 1
            ), 1)                AS "budgetHuf",
            o.total_spent * COALESCE((
              SELECT er.rate_to_huf FROM exchange_rates er
               WHERE er.currency_code = o.currency
               ORDER BY er.valid_from DESC LIMIT 1
            ), 1)                AS "totalSpentHuf",
            o.source,
            a.role,
            EXISTS (
              SELECT 1 FROM favorite_trips f
              WHERE f.trip_id = o.id AND f.user_id = $1
            ) AS favorite
       FROM user_trip_access a
       JOIN trip_overview o ON o.id = a.trip_id
       ${tripDestinationJoin}
      WHERE a.user_id = $1
      ORDER BY o.start_date`,
    [currentUserId(res)],
  );
  res.json({ trips: rows });
});

async function insertTrip(db: typeof pool | PoolClient, userId: string, input: z.infer<typeof tripCreateSchema>, source: 'manual' | 'ai') {
  if (input.endDate < input.startDate) throw new HttpError(400, 'Az utazás vége nem lehet korábbi a kezdeténél.');
  const destination = requireCatalogDestination(await findCatalogDestination(db, input.destinationSlug, input.destinationName, input.country));
  const { rows } = await db.query<{ id: string }>(
    `INSERT INTO trips (owner_id, name, destination_name, country, destination_id, trip_type, start_date, end_date,
                        travelers, budget, currency, description, source)
     VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13)
     RETURNING id`,
    [userId, input.name, destination.name, destination.country, destination.id, input.tripType,
     input.startDate, input.endDate, input.travelers, input.budget, input.currency, input.description ?? null, source],
  );
  if (!rows[0]) throw new Error('Trip insert returned no ID.');
  return rows[0].id;
}

tripsRouter.post('/', async (req, res) => {
  const input = parseBody(tripCreateSchema, req.body);
  const tripId = await insertTrip(pool, currentUserId(res), input, 'manual');
  res.status(201).json({ tripId });
});

const generatedTripSchema = tripCreateSchema.extend({
  days: z.array(z.object({
    title: z.string().trim().max(80),
    activities: z.array(activityInput.extend({ isAi: z.boolean() })).max(200),
  }).strict()).min(1).max(14),
});

tripsRouter.post('/generated', async (req, res) => {
  const { days, ...input } = parseBody(generatedTripSchema, req.body);
  const dayCount = (Date.parse(input.endDate) - Date.parse(input.startDate)) / 86400000 + 1;
  if (days.length !== dayCount || days.some(({ activities }, index) => activities.some(({ dayNumber }) => dayNumber !== index + 1))) {
    throw new HttpError(400, 'A napi útiterv nem egyezik az utazás dátumaival.');
  }
  if (!days.some(({ activities }) => activities.length)) throw new HttpError(400, 'Az útitervben legalább egy programnak lennie kell.');

  const userId = currentUserId(res);
  const client = await pool.connect();
  let tripId: string;
  try {
    await client.query('BEGIN');
    tripId = await insertTrip(client, userId, input, 'ai');
    for (const [index, day] of days.entries()) {
      await client.query('INSERT INTO trip_days (trip_id, day_number, title) VALUES ($1,$2,$3)', [tripId, index + 1, day.title]);
      for (const [order, activity] of day.activities.entries()) {
        await client.query(
          `INSERT INTO activities (trip_id, day_number, start_time, duration_min, sort_order, title, location,
                                   category, cost, note, is_ai, created_by)
           VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12)`,
          [tripId, activity.dayNumber, activity.startTime, activity.durationMin, order, activity.title,
           activity.location, activity.category, activity.cost, activity.note, activity.isAi, userId],
        );
      }
    }
    await client.query('COMMIT');
  } catch (error) {
    await client.query('ROLLBACK');
    throw error;
  } finally {
    client.release();
  }
  res.status(201).json({ tripId });
});

tripsRouter.patch('/:tripId', async (req, res) => {
  const input = parseBody(tripCreateSchema, req.body);
  if (input.endDate < input.startDate) throw new HttpError(400, 'Az utazás vége nem lehet korábbi a kezdeténél.');
  await withTripEditor(req, res, async (client, tripId) => {
    const destination = await findCatalogDestination(client, input.destinationSlug, input.destinationName, input.country);
    const { rows } = await client.query<{ destination_name: string; country: string | null; destination_id: string | null }>(
      'SELECT destination_name, country, destination_id FROM trips WHERE id = $1', [tripId],
    );
    const previous = rows[0]!;
    const keepsPrevious = input.destinationName === previous.destination_name.trim()
      && (input.country ?? null) === (previous.country?.trim() ?? null);
    if (!destination && (input.destinationSlug || !keepsPrevious)) {
      requireCatalogDestination(destination);
    }
    await client.query(
      `UPDATE trips SET name = $2, destination_name = $3, country = $4, destination_id = $5,
        trip_type = $6, start_date = $7, end_date = $8, travelers = $9, budget = $10, currency = $11, description = $12
        WHERE id = $1`,
      [tripId, input.name, destination?.name ?? previous.destination_name, destination?.country ?? previous.country,
        destination?.id ?? previous.destination_id, input.tripType, input.startDate, input.endDate,
        input.travelers, input.budget, input.currency, input.description ?? null],
    );
  });
  res.status(204).end();
});

tripsRouter.post('/:tripId/cost-participants', async (req, res) => {
  const { name } = parseBody(z.object({ name: z.string().trim().min(1).max(60) }).strict(), req.body);
  let participant;
  let created = false;
  await withTripEditor(req, res, async (client, tripId) => {
    const existing = await client.query(
      `SELECT id, display_name AS "displayName", role FROM trip_participants
       WHERE trip_id=$1 AND role='guest' AND lower(btrim(display_name))=lower($2)
       ORDER BY invited_at, id LIMIT 1`,
      [tripId, name],
    );
    if (existing.rows[0]) {
      participant = existing.rows[0];
      return;
    }
    const { rows } = await client.query(
      `INSERT INTO trip_participants (trip_id, display_name, role, invited_by)
       VALUES ($1,$2,'guest',$3)
       RETURNING id, display_name AS "displayName", role`,
      [tripId, name, currentUserId(res)],
    );
    participant = rows[0];
    created = true;
  });
  res.status(created ? 201 : 200).json({ participant });
});

tripsRouter.get('/:id', async (req, res) => {
  const userId = currentUserId(res);
  const tripResult = await pool.query(
    `SELECT o.id, o.name, o.destination_name, o.country, o.trip_type, o.start_date, o.end_date,
            o.day_count, o.status, o.travelers, o.budget, o.currency, o.total_spent, o.description, o.notes, o.source,
            COALESCE(linked.image_ref, matched.image_ref) AS "imageRef",
            CASE WHEN matched.image_ref IS NOT NULL THEN matched.image_alt ELSE linked.image_alt END AS "imageAlt",
            a.role, a.participant_id AS "currentParticipantId",
            EXISTS (
              SELECT 1 FROM favorite_trips f WHERE f.user_id = $1 AND f.trip_id = o.id
            ) AS favorite,
            o.budget * COALESCE((
              SELECT er.rate_to_huf FROM exchange_rates er
               WHERE er.currency_code = o.currency
               ORDER BY er.valid_from DESC LIMIT 1
            ), 1) AS "budgetHuf",
            o.total_spent * COALESCE((
              SELECT er.rate_to_huf FROM exchange_rates er
               WHERE er.currency_code = o.currency
               ORDER BY er.valid_from DESC LIMIT 1
            ), 1) AS "totalSpentHuf"
       FROM user_trip_access a
       JOIN trip_overview o ON o.id = a.trip_id
       ${tripDestinationJoin}
      WHERE a.user_id = $1 AND o.id = $2`,
    [userId, req.params.id],
  );
  if (!tripResult.rows[0]) throw new HttpError(404, 'Az utazás nem található.');

  const trip = tripResult.rows[0];
  const [days, activities, stays, transports, expenses, packing, participants, ledger] = await Promise.all([
    pool.query(`SELECT day_number AS "dayNumber", title FROM trip_days WHERE trip_id = $1 ORDER BY day_number`, [trip.id]),
    pool.query(`SELECT id, day_number AS "dayNumber", start_time AS "startTime", duration_min AS "durationMin",
                       sort_order AS "sortOrder", title, location, category, cost, note, is_ai AS "isAi"
                  FROM activities WHERE trip_id = $1 ORDER BY day_number, start_time, sort_order, id`, [trip.id]),
    pool.query(`SELECT id, name, address, check_in AS "checkIn", check_out AS "checkOut",
                       booking_ref AS "bookingRef", price, notes, latitude, longitude
                  FROM stays WHERE trip_id = $1 ORDER BY check_in`, [trip.id]),
    pool.query(`SELECT id, transport_type AS "transportType", scope, from_place AS "fromPlace",
                       to_place AS "toPlace", to_char(depart_at, 'YYYY-MM-DD"T"HH24:MI:SS') AS "departAt",
                       to_char(arrive_at, 'YYYY-MM-DD"T"HH24:MI:SS') AS "arriveAt",
                       booking_ref AS "bookingRef", cost, notes
                  FROM transports WHERE trip_id = $1 ORDER BY depart_at`, [trip.id]),
    pool.query(`SELECT e.id, e.title, e.category, e.amount, e.expense_date AS "expenseDate", e.note,
                       p.display_name AS "paidBy", e.paid_by AS "paidById", e.split_method AS "splitMethod",
                       COALESCE((
                         SELECT jsonb_agg(jsonb_strip_nulls(jsonb_build_object('participantId', s.participant_id, 'amount', s.share_amount, 'weight', s.ratio_weight))
                                          ORDER BY s.participant_id)
                         FROM expense_shares s WHERE s.trip_id=e.trip_id AND s.expense_id=e.id
                       ), '[]'::jsonb) AS shares
                  FROM expenses e
                  JOIN trip_participants p ON p.id = e.paid_by AND p.trip_id = e.trip_id
                 WHERE e.trip_id = $1 ORDER BY e.expense_date DESC, e.created_at DESC, e.id`, [trip.id]),
    readPacking(pool, trip.id),
    pool.query(`SELECT id, display_name AS "displayName", role, accepted_at AS "acceptedAt"
                  FROM trip_participants WHERE trip_id = $1 AND (role='guest' OR accepted_at IS NOT NULL) ORDER BY role, display_name`, [trip.id]),
    pool.query(`SELECT
      COALESCE((
        SELECT jsonb_agg(jsonb_build_object(
          'participantId', b.participant_id, 'displayName', b.display_name,
          'paid', b.paid_total, 'share', b.share_total, 'balance', b.balance
        ) ORDER BY b.display_name, b.participant_id)
        FROM participant_balances b
        JOIN trip_participants p ON p.id=b.participant_id AND p.trip_id=b.trip_id
        WHERE b.trip_id=$1 AND (p.role='guest' OR p.accepted_at IS NOT NULL
          OR b.share_total<>0 OR b.paid_total<>0 OR b.settled_in<>0 OR b.settled_out<>0)
      ), '[]'::jsonb) AS balances,
      COALESCE((
        SELECT jsonb_agg(jsonb_build_object(
          'debtorId', debtor_id, 'creditorId', creditor_id, 'amount', amount
        ) ORDER BY amount DESC, debtor_id, creditor_id)
        FROM participant_debts WHERE trip_id=$1
      ), '[]'::jsonb) AS debts`, [trip.id]),
  ]);

  res.json({
    trip: {
      ...trip,
      name: trip.name,
      destinationName: trip.destination_name,
      country: trip.country,
      tripType: trip.trip_type,
      startDate: trip.start_date,
      endDate: trip.end_date,
      dayCount: trip.day_count,
      status: trip.status,
      travelers: trip.travelers,
      budget: trip.budget,
      totalSpent: trip.total_spent,
      description: trip.description,
      notes: trip.notes,
      source: trip.source,
      imageRef: trip.imageRef,
      imageAlt: trip.imageAlt,
    },
    currentParticipantId: trip.currentParticipantId,
    dayTitles: Object.fromEntries(days.rows.map((day) => [day.dayNumber, day.title])),
    activities: activities.rows,
    stays: stays.rows,
    transports: transports.rows,
    expenses: expenses.rows,
    packing,
    participants: participants.rows,
    costLedger: ledger.rows[0],
  });
});

tripsRouter.put('/:id/favorite', async (req, res) => {
  const { rows } = await pool.query(
    `WITH accessible_trip AS (
       SELECT trip_id FROM user_trip_access WHERE user_id = $1 AND trip_id = $2
     ), added AS (
       INSERT INTO favorite_trips (user_id, trip_id)
       SELECT $1, trip_id FROM accessible_trip
       ON CONFLICT DO NOTHING
       RETURNING trip_id
     )
     SELECT EXISTS (SELECT 1 FROM added) AS created FROM accessible_trip`,
    [currentUserId(res), req.params.id],
  );
  if (!rows[0]) throw new HttpError(404, 'Az utazás nem található.');
  res.status(rows[0].created ? 201 : 200).json({ favorite: true });
});

tripsRouter.delete('/:id/favorite', async (req, res) => {
  await pool.query(
    'DELETE FROM favorite_trips WHERE user_id = $1 AND trip_id = $2',
    [currentUserId(res), req.params.id],
  );
  res.json({ favorite: false });
});

tripsRouter.delete('/:id', async (req, res) => {
  const { rows } = await pool.query(
    `DELETE FROM trips t
     WHERE t.id = $2
       AND EXISTS (SELECT 1 FROM trips t2 WHERE t2.id = $2 AND t2.owner_id = $1)
     RETURNING t.id`,
    [currentUserId(res), req.params.id],
  );
  if (!rows[0]) throw new HttpError(404, 'Az utazás nem található vagy nincs jogosultságod a törléshez.');
  res.status(204).end();
});
