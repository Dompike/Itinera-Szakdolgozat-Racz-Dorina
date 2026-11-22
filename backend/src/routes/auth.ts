import bcrypt from 'bcryptjs';
import { createHash, randomBytes } from 'node:crypto';
import { Router, type Response } from 'express';
import { z } from 'zod';
import { config } from '../config.ts';
import { pool } from '../db.ts';
import { logger } from '../logger.ts';
import { HttpError } from '../http-error.ts';
import { clearRefreshCookie, currentUserId, readCookie, requireAuth, signToken } from '../middleware/auth.ts';
import { parseBody } from '../validation.ts';

export const authRouter = Router();

// A jelszó-hash számításának költsége: nagyobb szám = lassabb, de nehezebben törhető
const BCRYPT_ROUNDS = 12;

// A kliensnek visszaadott felhasználói adatok (a jelszó-hash soha nem kerül ki!)
const USER_COLUMNS = `
  id, email, first_name AS "firstName", last_name AS "lastName",
  full_name AS "fullName", home_city AS "homeCity",
  default_currency AS "defaultCurrency", travel_style AS "travelStyle",
  pace, theme, created_at AS "createdAt"`;

// ---------- Bemeneti sémák (zod) ----------
// A zod ellenőrzi a kérés törzsét; hibás adatnál ZodError-t dob, amit a
// hibakezelő 400-as válasszá alakít.

const registerSchema = z.object({
  firstName: z.string().trim().min(1, 'Add meg a keresztneved.').max(30),
  lastName: z.string().trim().min(1, 'Add meg a vezetékneved.').max(30),
  email: z.email('Érvénytelen e-mail-cím.').trim().toLowerCase(),
  password: z.string().min(8, 'A jelszó legalább 8 karakter legyen.').max(72),
  acceptTerms: z.literal(true, { error: 'Az adatkezelési feltételek elfogadása kötelező.' }),
});

const loginSchema = z.object({
  email: z.email('Érvénytelen e-mail-cím.').trim().toLowerCase(),
  password: z.string().min(1, 'Add meg a jelszavad.'),
  rememberMe: z.boolean().default(false),
});

const refreshSchema = z.object({}).strict();
const resetRequestSchema = z.object({ email: z.email('Érvénytelen e-mail-cím.').trim().toLowerCase() });
const resetConfirmSchema = z.object({
  token: z.string().regex(/^[a-f0-9]{64}$/, 'A visszaállító link érvénytelen.'),
  password: z.string().min(8, 'A jelszó legalább 8 karakter legyen.').max(72),
});
const updateProfileSchema = z.object({
  firstName: z.string().trim().min(1, 'Add meg a keresztneved.').max(30),
  lastName: z.string().trim().min(1, 'Add meg a vezetékneved.').max(30),
  email: z.email('Érvénytelen e-mail-cím.').trim().toLowerCase(),
  homeCity: z.string().trim().max(40).nullable().optional(),
  defaultCurrency: z.enum(['HUF', 'EUR', 'USD', 'GBP', 'CHF']).optional(),
  travelStyle: z.enum(['relax', 'culture', 'food', 'adventure', 'romantic']).nullable().optional(),
  pace: z.enum(['relaxed', 'balanced', 'intense']).nullable().optional(),
  theme: z.enum(['system', 'light', 'dark']).optional(),
}).strict();
const changePasswordSchema = z.object({
  currentPassword: z.string().min(1, 'Add meg a jelenlegi jelszavad.'),
  newPassword: z.string().min(8, 'Az új jelszó legalább 8 karakter legyen.').max(72),
}).strict();
const deleteAccountSchema = z.object({
  password: z.string().min(1, 'Add meg a jelszavad a fiók törléséhez.'),
}).strict();
const REFRESH_COOKIE = 'itinera_refresh';
const hashToken = (token: string) => createHash('sha256').update(token).digest('hex');
const refreshExpiry = (rememberMe: boolean) => {
  const date = new Date();
  date.setDate(date.getDate() + (rememberMe ? config.refreshTokenDays : 1));
  return date;
};
const setRefreshCookie = (res: Response, token: string, expiresAt: Date) => {
  const attributes = [
    `${REFRESH_COOKIE}=${encodeURIComponent(token)}`,
    `Max-Age=${Math.floor((expiresAt.getTime() - Date.now()) / 1000)}`,
    'Path=/api/auth',
    'HttpOnly',
    'SameSite=Lax',
    ...(config.secureCookies ? ['Secure'] : []),
  ];
  res.setHeader('Set-Cookie', attributes.join('; '));
};

async function issueRefreshToken(userId: string, rememberMe: boolean, res: Response): Promise<void> {
  const token = randomBytes(48).toString('base64url');
  const expiresAt = refreshExpiry(rememberMe);
  await pool.query(
    `INSERT INTO refresh_tokens (user_id, token_hash, expires_at, remember_me) VALUES ($1, $2, $3, $4)`,
    [userId, hashToken(token), expiresAt, rememberMe],
  );
  setRefreshCookie(res, token, expiresAt);
}

// ---------- Végpontok ----------

// POST /api/auth/register – regisztráció, válaszként tokent és felhasználót kap a kliens
authRouter.post('/register', async (req, res) => {
  const input = parseBody(registerSchema, req.body);
  const passwordHash = await bcrypt.hash(input.password, BCRYPT_ROUNDS);
  const fullName = `${input.lastName} ${input.firstName}`;

  try {
    const { rows } = await pool.query(
      `INSERT INTO users (email, password_hash, first_name, last_name, full_name, terms_accepted_at)
       VALUES ($1, $2, $3, $4, $5, now())
       RETURNING ${USER_COLUMNS}`,
      [input.email, passwordHash, input.firstName, input.lastName, fullName],
    );
    const user = rows[0];
    await issueRefreshToken(user.id, true, res);
    res.status(201).json({ token: signToken(user.id), user });
  } catch (err) {
    // 23505 = unique_violation: ezzel az e-mail-címmel már van fiók
    if (err instanceof Error && 'code' in err && err.code === '23505') {
      throw new HttpError(409, 'Ezzel az e-mail-címmel már regisztráltak.');
    }
    throw err;
  }
});

// POST /api/auth/login – bejelentkezés e-mail-címmel és jelszóval
authRouter.post('/login', async (req, res) => {
  const input = parseBody(loginSchema, req.body);

  const { rows } = await pool.query(
    `SELECT ${USER_COLUMNS}, password_hash FROM users WHERE lower(email) = $1`,
    [input.email],
  );
  const row = rows[0];

  // Ugyanaz az üzenet, ha nincs ilyen fiók és ha rossz a jelszó: így nem
  // derül ki, hogy egy e-mail-cím regisztrálva van-e.
  if (!row || !(await bcrypt.compare(input.password, row.password_hash))) {
    throw new HttpError(401, 'Hibás e-mail-cím vagy jelszó.');
  }

  await pool.query('UPDATE users SET last_login_at = now() WHERE id = $1', [row.id]);
  const { password_hash: _hash, ...user } = row;
  await issueRefreshToken(user.id, input.rememberMe, res);
  res.json({ token: signToken(user.id), user });
});

authRouter.post('/refresh', async (req, res) => {
  parseBody(refreshSchema, req.body);
  const rawToken = readCookie(req, REFRESH_COOKIE);
  if (!rawToken) throw new HttpError(401, 'A munkamenet lejárt. Jelentkezz be újra.');

  const { rows } = await pool.query(
    `SELECT id, user_id, remember_me FROM refresh_tokens
      WHERE token_hash = $1 AND revoked_at IS NULL AND expires_at > now()`,
    [hashToken(rawToken)],
  );
  const stored = rows[0];
  if (!stored) {
    clearRefreshCookie(res);
    throw new HttpError(401, 'A munkamenet lejárt. Jelentkezz be újra.');
  }

  await pool.query('UPDATE refresh_tokens SET revoked_at = now(), last_used_at = now() WHERE id = $1', [stored.id]);
  await issueRefreshToken(stored.user_id, stored.remember_me, res);
  res.json({ token: signToken(stored.user_id) });
});

authRouter.post('/logout', async (req, res) => {
  const rawToken = readCookie(req, REFRESH_COOKIE);
  if (rawToken) {
    await pool.query(
      'UPDATE refresh_tokens SET revoked_at = now() WHERE token_hash = $1 AND revoked_at IS NULL',
      [hashToken(rawToken)],
    );
  }
  clearRefreshCookie(res);
  res.status(204).end();
});

authRouter.post('/password-reset/request', async (req, res) => {
  const input = parseBody(resetRequestSchema, req.body);
  const mail = config.passwordResetMail;
  if (!mail) throw new HttpError(503, 'Az e-mailes jelszó-visszaállítás jelenleg nem érhető el.');

  const token = randomBytes(32).toString('hex');
  const client = await pool.connect();
  let recipient: string | undefined;
  try {
    await client.query('BEGIN');
    const { rows: [user] } = await client.query<{ id: string; email: string }>(
      'SELECT id, email FROM users WHERE lower(email) = $1 FOR UPDATE', [input.email],
    );
    if (user) {
      const { rowCount } = await client.query(
        `INSERT INTO password_reset_tokens (user_id, token_hash, expires_at)
         SELECT $1, $2, now() + interval '1 hour'
         WHERE NOT EXISTS (
           SELECT 1 FROM password_reset_tokens
           WHERE user_id = $1 AND created_at > now() - interval '2 minutes'
         )`,
        [user.id, hashToken(token)],
      );
      if (rowCount) recipient = user.email;
    }
    await client.query('COMMIT');
  } catch (err) {
    await client.query('ROLLBACK');
    throw err;
  } finally {
    client.release();
  }

  res.json({ message: 'Ha létezik fiók ezzel az e-mail-címmel, hamarosan megérkezik a visszaállító link.' });
  if (!recipient) return;

  const link = new URL(mail.url);
  link.hash = `/reset-password?token=${token}`;
  // A válasz nem vár a szolgáltatóra, így a kézbesítés ideje nem árulja el, létezik-e a fiók.
  try {
    const response = await fetch('https://api.resend.com/emails', {
      method: 'POST',
      headers: { Authorization: `Bearer ${mail.apiKey}`, 'Content-Type': 'application/json' },
      signal: AbortSignal.timeout(10_000),
      body: JSON.stringify({
        from: mail.from,
        to: [recipient],
        subject: 'Itinera – Jelszó-visszaállítás',
        text: `Az új jelszavadat ezen a linken adhatod meg:\n\n${link}\n\nA link egy óráig érvényes és egyszer használható. Ha nem te kérted a visszaállítást, hagyd figyelmen kívül ezt a levelet.`,
      }),
    });
    await response.body?.cancel();
    if (!response.ok) logger.warn('Password reset email rejected', { status: response.status });
  } catch {
    logger.warn('Password reset email delivery request failed');
  }
});

authRouter.post('/password-reset/confirm', async (req, res) => {
  const input = parseBody(resetConfirmSchema, req.body);
  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    const { rows } = await client.query(
      `SELECT users.id AS user_id FROM users
        JOIN password_reset_tokens AS reset ON reset.user_id = users.id
        WHERE reset.token_hash = $1 AND reset.used_at IS NULL AND reset.expires_at > now()
        FOR UPDATE OF users`,
      [hashToken(input.token)],
    );
    if (!rows[0]) throw new HttpError(400, 'A visszaállító link érvénytelen vagy lejárt.');
    const userId = rows[0].user_id;
    const { rowCount } = await client.query(
      `UPDATE password_reset_tokens SET used_at = now()
       WHERE token_hash = $1 AND used_at IS NULL AND expires_at > clock_timestamp()`,
      [hashToken(input.token)],
    );
    if (!rowCount) throw new HttpError(400, 'A visszaállító link érvénytelen vagy lejárt.');
    await client.query('UPDATE users SET password_hash = $1, updated_at = now() WHERE id = $2', [
      await bcrypt.hash(input.password, BCRYPT_ROUNDS),
      userId,
    ]);
    await client.query('UPDATE password_reset_tokens SET used_at = now() WHERE user_id = $1 AND used_at IS NULL', [userId]);
    await client.query('UPDATE refresh_tokens SET revoked_at = now() WHERE user_id = $1 AND revoked_at IS NULL', [userId]);
    await client.query('COMMIT');
  } catch (err) {
    await client.query('ROLLBACK');
    throw err;
  } finally {
    client.release();
  }
  clearRefreshCookie(res);
  res.json({ message: 'A jelszavad sikeresen módosult.' });
});

// GET /api/auth/me – a bejelentkezett felhasználó adatai (védett végpont)
authRouter.get('/me', requireAuth, async (_req, res) => {
  const { rows } = await pool.query(`SELECT ${USER_COLUMNS} FROM users WHERE id = $1`, [currentUserId(res)]);
  if (!rows[0]) throw new HttpError(404, 'A felhasználó nem található.');
  res.json({ user: rows[0] });
});

// PATCH /api/auth/me – a profiladatok frissítése
authRouter.patch('/me', requireAuth, async (req, res) => {
  const input = parseBody(updateProfileSchema, req.body);
  const userId = currentUserId(res);
  const fullName = `${input.lastName} ${input.firstName}`;
  try {
    const { rows } = await pool.query(
      `UPDATE users
       SET first_name = $1, last_name = $2, full_name = $3, email = $4,
           home_city = $5,
           default_currency = COALESCE($6, default_currency),
           travel_style = $7, pace = $8, theme = COALESCE($9, theme),
           updated_at = now()
       WHERE id = $10
       RETURNING ${USER_COLUMNS}`,
      [input.firstName, input.lastName, fullName, input.email, input.homeCity,
       input.defaultCurrency, input.travelStyle, input.pace, input.theme, userId],
    );
    if (!rows[0]) throw new HttpError(404, 'A felhasználó nem található.');
    res.json({ user: rows[0] });
  } catch (err) {
    if (err instanceof Error && 'code' in err && err.code === '23505') {
      throw new HttpError(409, 'Ezzel az e-mail-címmel már van regisztrált fiók.');
    }
    throw err;
  }
});

// POST /api/auth/password/change – meglévő jelszó ellenőrzése után csere
authRouter.post('/password/change', requireAuth, async (req, res) => {
  const input = parseBody(changePasswordSchema, req.body);
  const userId = currentUserId(res);
  const { rows } = await pool.query('SELECT password_hash FROM users WHERE id = $1', [userId]);
  if (!rows[0]) throw new HttpError(404, 'A felhasználó nem található.');
  if (!(await bcrypt.compare(input.currentPassword, rows[0].password_hash))) {
    throw new HttpError(400, 'A jelenlegi jelszó nem megfelelő.');
  }
  await pool.query('UPDATE users SET password_hash = $1, updated_at = now() WHERE id = $2',
    [await bcrypt.hash(input.newPassword, BCRYPT_ROUNDS), userId]);
  await pool.query('UPDATE refresh_tokens SET revoked_at = now(), last_used_at = now() WHERE user_id = $1 AND revoked_at IS NULL', [userId]);
  res.json({ message: 'A jelszavad sikeresen módosult.' });
});

// DELETE /api/auth/me – fiók törlése jelszó ellenőrzéssel
authRouter.delete('/me', requireAuth, async (req, res) => {
  const input = parseBody(deleteAccountSchema, req.body);
  const userId = currentUserId(res);
  const { rows } = await pool.query('SELECT password_hash FROM users WHERE id = $1', [userId]);
  if (!rows[0]) throw new HttpError(404, 'A felhasználó nem található.');
  if (!(await bcrypt.compare(input.password, rows[0].password_hash))) {
    throw new HttpError(400, 'A jelszó nem megfelelő.');
  }
  await pool.query('DELETE FROM users WHERE id = $1', [userId]);
  clearRefreshCookie(res);
  res.status(204).end();
});
