import { Router } from 'express';
import { pool } from '../db.ts';
import { HttpError } from '../http-error.ts';
import { currentUserId, requireAuth } from '../middleware/auth.ts';

export const destinationsRouter = Router();
destinationsRouter.use(requireAuth);

destinationsRouter.get('/', async (_req, res) => {
  const { rows } = await pool.query(
    `SELECT d.id, d.slug, d.name, d.country, d.tagline, d.best_season AS "bestSeason",
            d.avg_daily_cost AS "avgDailyCost", d.cost_currency AS "costCurrency",
            d.image_ref AS "imageRef", d.image_alt AS "imageAlt",
            EXISTS (
              SELECT 1 FROM favorite_destinations f
              WHERE f.destination_id = d.id AND f.user_id = $1
            ) AS "isFavorite"
       FROM destinations d
      ORDER BY d.name`,
    [currentUserId(res)],
  );
  res.json({ destinations: rows });
});

destinationsRouter.put('/:slug/favorite', async (req, res) => {
  const { rows } = await pool.query(
    `INSERT INTO favorite_destinations (user_id, destination_id)
     SELECT $1, d.id FROM destinations d WHERE d.slug = $2
     ON CONFLICT DO NOTHING
     RETURNING destination_id`,
    [currentUserId(res), req.params.slug],
  );
  if (!rows[0]) throw new HttpError(404, 'Az úti cél nem található.');
  res.status(201).json({ favorite: true });
});

destinationsRouter.delete('/:slug/favorite', async (req, res) => {
  const { rowCount } = await pool.query(
    `DELETE FROM favorite_destinations f
      USING destinations d
     WHERE f.destination_id = d.id
       AND f.user_id = $1
       AND d.slug = $2`,
    [currentUserId(res), req.params.slug],
  );
  res.json({ favorite: false, removed: Boolean(rowCount) });
});
