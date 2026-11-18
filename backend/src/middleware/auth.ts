import type { NextFunction, Request, Response } from 'express';
import jwt from 'jsonwebtoken';
import { config } from '../config.ts';
import { HttpError } from '../http-error.ts';

/** Új JWT-token készítése a felhasználó azonosítójával (sub = subject). */
export function signToken(userId: string): string {
  return jwt.sign({ sub: userId }, config.jwtSecret, { expiresIn: config.jwtExpiresIn });
}

export function readCookie(req: Request, name: string): string | undefined {
  const cookies = req.header('Cookie')?.split(';') ?? [];
  const entry = cookies.find((cookie) => cookie.trim().startsWith(`${name}=`));
  return entry ? decodeURIComponent(entry.trim().slice(name.length + 1)) : undefined;
}

export function clearRefreshCookie(res: Response): void {
  res.setHeader('Set-Cookie', 'itinera_refresh=; Max-Age=0; Path=/api/auth; HttpOnly; SameSite=Lax');
}

/**
 * Védett végpontok előtt fut. A kliens a tokent így küldi:
 *   Authorization: Bearer <token>
 * Ha a token érvényes, a felhasználó azonosítója a res.locals.userId-ba kerül,
 * különben 401-es (Unauthorized) választ adunk.
 */
export function requireAuth(req: Request, res: Response, next: NextFunction): void {
  const header = req.headers.authorization;
  if (!header?.startsWith('Bearer ')) {
    throw new HttpError(401, 'Bejelentkezés szükséges.');
  }

  try {
    const payload = jwt.verify(header.slice('Bearer '.length), config.jwtSecret);
    if (typeof payload === 'string' || !payload.sub) throw new Error('Hibás token');
    res.locals.userId = payload.sub;
  } catch {
    throw new HttpError(401, 'A bejelentkezés lejárt vagy érvénytelen. Jelentkezz be újra.');
  }
  next();
}

/** A bejelentkezett felhasználó azonosítója (csak requireAuth után használható). */
export function currentUserId(res: Response): string {
  return res.locals.userId as string;
}
