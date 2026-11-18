import type { NextFunction, Request, Response } from 'express';
import { HttpError } from '../http-error.ts';
import { config } from '../config.ts';

export function cors(req: Request, res: Response, next: NextFunction): void {
  const origin = req.header('Origin');
  if (origin && !config.corsOrigins.includes(origin)) {
    if (req.method === 'OPTIONS') {
      throw new HttpError(403, 'Ez a kliens eredete nem engedélyezett.');
    }
    next();
    return;
  }

  if (origin) {
    res.setHeader('Access-Control-Allow-Origin', origin);
    res.setHeader('Vary', 'Origin');
    res.setHeader('Access-Control-Allow-Credentials', 'true');
  }
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type, Authorization, X-Request-Id');
  res.setHeader('Access-Control-Allow-Methods', 'GET, POST, PATCH, PUT, DELETE, OPTIONS');

  if (req.method === 'OPTIONS') {
    res.status(204).end();
    return;
  }
  next();
}
