import bcrypt from 'bcryptjs';
import { Router } from 'express';
import { z } from 'zod';
import { pool } from '../db.ts';
import { HttpError } from '../http-error.ts';
import { currentUserId, requireAuth, signToken } from '../middleware/auth.ts';

export const authRouter = Router();

// A jelszó-hash számításának költsége: nagyobb szám = lassabb, de nehezebben törhető
const BCRYPT_ROUNDS = 12;

// A kliensnek visszaadott felhasználói adatok (a jelszó-hash soha nem kerül ki!)
const USER_COLUMNS = `
  id, email, full_name AS "fullName", home_city AS "homeCity",
  default_currency AS "defaultCurrency", travel_style AS "travelStyle",
  pace, theme, created_at AS "createdAt"`;

// ---------- Bemeneti sémák (zod) ----------
// A zod ellenőrzi a kérés törzsét; hibás adatnál ZodError-t dob, amit a
// hibakezelő 400-as válasszá alakít.

const registerSchema = z.object({
  fullName: z.string().trim().min(1, 'Add meg a neved.').max(60),
  email: z.email('Érvénytelen e-mail-cím.').trim().toLowerCase(),
  password: z.string().min(8, 'A jelszó legalább 8 karakter legyen.').max(72),
  acceptTerms: z.literal(true, { error: 'Az adatkezelési feltételek elfogadása kötelező.' }),
});

const loginSchema = z.object({
  email: z.email('Érvénytelen e-mail-cím.').trim().toLowerCase(),
  password: z.string().min(1, 'Add meg a jelszavad.'),
});

// ---------- Végpontok ----------

// POST /api/auth/register – regisztráció, válaszként tokent és felhasználót kap a kliens
authRouter.post('/register', async (req, res) => {
  const input = registerSchema.parse(req.body);
  const passwordHash = await bcrypt.hash(input.password, BCRYPT_ROUNDS);

  try {
    const { rows } = await pool.query(
      `INSERT INTO users (email, password_hash, full_name, terms_accepted_at)
       VALUES ($1, $2, $3, now())
       RETURNING ${USER_COLUMNS}`,
      [input.email, passwordHash, input.fullName],
    );
    const user = rows[0];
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
  const input = loginSchema.parse(req.body);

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
  res.json({ token: signToken(user.id), user });
});

// GET /api/auth/me – a bejelentkezett felhasználó adatai (védett végpont)
authRouter.get('/me', requireAuth, async (_req, res) => {
  const { rows } = await pool.query(`SELECT ${USER_COLUMNS} FROM users WHERE id = $1`, [currentUserId(res)]);
  if (!rows[0]) throw new HttpError(404, 'A felhasználó nem található.');
  res.json({ user: rows[0] });
});
