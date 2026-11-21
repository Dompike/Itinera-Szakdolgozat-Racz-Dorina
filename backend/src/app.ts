import express from 'express';
import { fileURLToPath } from 'node:url';
import { cors } from './middleware/cors.ts';
import { errorHandler } from './middleware/error-handler.ts';
import { requestContext } from './middleware/request-context.ts';
import { requireAuth } from './middleware/auth.ts';
import { authRouter } from './routes/auth.ts';
import { healthRouter } from './routes/health.ts';
import { sharedTripsRouter } from './routes/sharing.ts';
import { itineraryGeneratorRouter } from './routes/itinerary-generator.ts';
import { tripsRouter } from './routes/trips.ts';
import { destinationsRouter } from './routes/destinations.ts';
import { config } from './config.ts';

/**
 * Az Express-alkalmazás összeállítása. Külön fájlban van a szerver
 * indításától (server.ts), így a tesztek elindítás nélkül is használhatják.
 */
export function createApp() {
  const app = express();

  app.disable('x-powered-by');
  app.use(requestContext);
  app.use(cors);
  // A fájlok base64-kódolása miatt csak a feltöltést fogadó végpontok kapnak nagyobb korlátot.
  app.use(/^\/api\/trips\/[^/]+\/(?:documents|logistics\/stays)(?:\/[^/]+)?\/?$/i,
    (req, res, next) => {
      if (req.method !== 'POST' && req.method !== 'PATCH') return next();
      requireAuth(req, res, next);
    },
    (req, res, next) => {
      if (req.method !== 'POST' && req.method !== 'PATCH') return next();
      express.json({ limit: '7mb' })(req, res, next);
    },
  );
  // A kérés JSON-törzsének beolvasása → req.body
  app.use(express.json({ limit: '1mb' }));

  // Útvonalak: minden REST-végpont a /api előtag alatt van
  app.use('/api/health', healthRouter);
  app.use('/api/auth', authRouter);
  app.use('/api/shared', sharedTripsRouter);
  app.use('/api/trips', tripsRouter);
  app.use('/api/itineraries/generate', itineraryGeneratorRouter);
  app.use('/api/destinations', destinationsRouter);

  // Ismeretlen /api útvonal → 404
  app.use('/api', (_req, res) => {
    res.status(404).json({ error: 'Nincs ilyen végpont.' });
  });

  if (config.environment === 'production') {
    app.use(express.static(fileURLToPath(new URL('../../web/dist/', import.meta.url))));
  }

  app.use((_req, res) => {
    res.status(404).json({ error: 'Nincs ilyen végpont.' });
  });

  // A hibakezelő mindig az utolsó
  app.use(errorHandler);

  return app;
}
