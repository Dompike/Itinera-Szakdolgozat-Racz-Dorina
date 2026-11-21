import { randomUUID } from 'node:crypto';
import type { NextFunction, Request, Response } from 'express';
import { logger } from '../logger.ts';

export function requestContext(req: Request, res: Response, next: NextFunction): void {
  const requestId = req.header('X-Request-Id')?.trim() || randomUUID();
  res.setHeader('X-Request-Id', requestId);
  const startedAt = performance.now();
  const path = req.originalUrl.startsWith('/api/shared/')
    ? (req.originalUrl.split('?', 1)[0] ?? '').replace(/^\/api\/shared\/[^/]+/, '/api/shared/:token')
    : req.originalUrl;

  res.on('finish', () => {
    logger.info('HTTP request completed', {
      requestId,
      method: req.method,
      path,
      status: res.statusCode,
      durationMs: Math.round(performance.now() - startedAt),
    });
  });

  next();
}
