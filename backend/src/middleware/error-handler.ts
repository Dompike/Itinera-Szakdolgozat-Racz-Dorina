import type { NextFunction, Request, Response } from 'express';
import { z } from 'zod';
import { HttpError } from '../http-error.ts';
import { logger } from '../logger.ts';

/**
 * Központi hibakezelő: minden végpontban dobott hiba ide érkezik
 * (az Express 5 az async függvények hibáit is automatikusan továbbítja).
 * A válasz mindig { error: '…' } alakú JSON, így a kliens egységesen kezelheti.
 */
export function errorHandler(err: unknown, _req: Request, res: Response, _next: NextFunction): void {
  // Hibás bemenet (zod-validáció): 400, mezőnkénti hibaüzenetekkel
  if (err instanceof z.ZodError) {
    res.status(400).json({ error: 'Hibás adatok.', fields: z.flattenError(err).fieldErrors });
    return;
  }

  if (err instanceof HttpError) {
    res.status(err.status).json({ error: err.message, ...(err.details ? err.details : {}) });
    return;
  }

  if (err instanceof Error && 'type' in err && err.type === 'entity.too.large') {
    res.status(413).json({ error: 'A kérés túl nagy.' });
    return;
  }

  // Váratlan hiba: a részleteket csak a szerver naplójába írjuk, a kliensnek nem
  logger.error('Unhandled request error', {
    error: err instanceof Error ? err.message : String(err),
    stack: err instanceof Error ? err.stack : undefined,
  });
  res.status(500).json({ error: 'Váratlan szerverhiba történt.' });
}
