import { Router } from 'express';
import { pool } from '../db.ts';
import { currentUserId, requireAuth } from '../middleware/auth.ts';

export const tripsRouter = Router();

// Minden utazás-végpont bejelentkezést igényel
tripsRouter.use(requireAuth);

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
            o.trip_type        AS "tripType",
            o.start_date       AS "startDate",
            o.end_date         AS "endDate",
            o.day_count        AS "dayCount",
            o.status,
            o.travelers,
            o.budget,
            o.currency,
            o.total_spent      AS "totalSpent",
            o.source,
            a.role
       FROM user_trip_access a
       JOIN trip_overview o ON o.id = a.trip_id
      WHERE a.user_id = $1
      ORDER BY o.start_date`,
    [currentUserId(res)],
  );
  res.json({ trips: rows });
});
