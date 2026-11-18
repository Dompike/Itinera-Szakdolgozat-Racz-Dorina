import express from 'express';
import { cors } from './middleware/cors.ts';
import { errorHandler } from './middleware/error-handler.ts';
import { requestContext } from './middleware/request-context.ts';
import { authRouter } from './routes/auth.ts';
import { healthRouter } from './routes/health.ts';
import { tripsRouter } from './routes/trips.ts';
import { destinationsRouter } from './routes/destinations.ts';

/**
 * Az Express-alkalmazás összeállítása. Külön fájlban van a szerver
 * indításától (server.ts), így a tesztek elindítás nélkül is használhatják.
 */
export function createApp() {
  const app = express();

  app.disable('x-powered-by');
  app.use(requestContext);
  app.use(cors);
  // A kérés JSON-törzsének beolvasása → req.body
  app.use(express.json({ limit: '1mb' }));

  // Útvonalak: minden REST-végpont a /api előtag alatt van
  app.use('/api/health', healthRouter);
  app.use('/api/auth', authRouter);
  app.use('/api/trips', tripsRouter);
  app.use('/api/destinations', destinationsRouter);

  // Ismeretlen /api útvonal → 404
  app.use('/api', (_req, res) => {
    res.status(404).json({ error: 'Nincs ilyen végpont.' });
  });

  app.use((_req, res) => {
    res.status(404).json({ error: 'Nincs ilyen végpont.' });
  });

  // A hibakezelő mindig az utolsó
  app.use(errorHandler);

  return app;
}
