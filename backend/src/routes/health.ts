import { Router } from 'express';
import { pool } from '../db.ts';
import { logger } from '../logger.ts';

export const healthRouter = Router();

// GET /api/health – fut-e a szerver, és eléri-e az adatbázist?
healthRouter.get('/', async (_req, res) => {
  const commit = process.env.RENDER_GIT_COMMIT;
  if (commit && /^[a-f0-9]{40}$/u.test(commit)) res.setHeader('X-Itinera-Commit', commit);
  try {
    await pool.query('SELECT 1');
    res.json({ status: 'ok', database: 'ok' });
  } catch (err) {
    logger.error('Database health check failed', {
      error: err instanceof Error ? err.message : String(err),
    });
    res.status(503).json({ status: 'error', database: 'unreachable' });
  }
});
