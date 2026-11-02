import { Router } from 'express';
import { pool } from '../db.ts';

export const healthRouter = Router();

// GET /api/health – fut-e a szerver, és eléri-e az adatbázist?
healthRouter.get('/', async (_req, res) => {
  try {
    await pool.query('SELECT 1');
    res.json({ status: 'ok', database: 'ok' });
  } catch (err) {
    console.error('Adatbázis-kapcsolati hiba:', err);
    res.status(503).json({ status: 'error', database: 'unreachable' });
  }
});
