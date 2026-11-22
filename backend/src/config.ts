import type { SignOptions } from 'jsonwebtoken';
import { z } from 'zod';

// A .env fájl betöltése a process.env-be (ha létezik). Éles környezetben a
// változókat általában a tárhely adja, ott a fájl hiányozhat.
try {
  process.loadEnvFile();
} catch {
  // nincs .env fájl – a környezeti változókat máshonnan kapjuk
}

const envSchema = z.object({
  PORT: z.coerce.number().int().min(1).max(65535).default(3000),
  DATABASE_URL: z.string().trim().min(1, 'A DATABASE_URL kötelező.'),
  JWT_SECRET: z.string().min(32, 'A JWT_SECRET legalább 32 karakter legyen.'),
  JWT_EXPIRES_IN: z.string().trim().min(1).default('15m'),
  REFRESH_TOKEN_DAYS: z.coerce.number().int().min(1).max(365).default(30),
  CORS_ORIGINS: z.string().trim().default('http://localhost:5173'),
  PASSWORD_RESET_URL: z.url({ protocol: /^https?$/ }).optional(),
  RESEND_API_KEY: z.string().trim().min(1).optional(),
  PASSWORD_RESET_FROM: z.string().trim().min(1).optional(),
  GROQ_API_KEY: z.string().optional(),
  GROQ_MODEL: z.string().trim().min(1).default('openai/gpt-oss-120b'),
  MAP_GEOCODER_URL: z.url().optional(),
  MAP_WALKING_ROUTE_URL: z.url().optional(),
  NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
});

const parsedEnv = envSchema.safeParse(process.env);
if (!parsedEnv.success) {
  const details = z.flattenError(parsedEnv.error).fieldErrors;
  throw new Error(`Hibás környezeti konfiguráció: ${JSON.stringify(details)}`);
}

const { PASSWORD_RESET_URL, RESEND_API_KEY, PASSWORD_RESET_FROM } = parsedEnv.data;
if (PASSWORD_RESET_URL && parsedEnv.data.NODE_ENV === 'production' && new URL(PASSWORD_RESET_URL).protocol !== 'https:') {
  throw new Error('Éles környezetben a PASSWORD_RESET_URL legyen HTTPS-cím.');
}

/** Az alkalmazás beállításai egy helyen, a környezeti változókból. */
export const config = {
  port: parsedEnv.data.PORT,
  databaseUrl: parsedEnv.data.DATABASE_URL,
  jwtSecret: parsedEnv.data.JWT_SECRET,
  jwtExpiresIn: parsedEnv.data.JWT_EXPIRES_IN as NonNullable<SignOptions['expiresIn']>,
  refreshTokenDays: parsedEnv.data.REFRESH_TOKEN_DAYS,
  corsOrigins: parsedEnv.data.CORS_ORIGINS.split(',').map((origin) => origin.trim()).filter(Boolean),
  environment: parsedEnv.data.NODE_ENV,
  passwordResetMail: PASSWORD_RESET_URL && RESEND_API_KEY && PASSWORD_RESET_FROM
    ? { url: PASSWORD_RESET_URL, apiKey: RESEND_API_KEY, from: PASSWORD_RESET_FROM }
    : undefined,
  groqApiKey: parsedEnv.data.GROQ_API_KEY?.trim(),
  groqModel: parsedEnv.data.GROQ_MODEL,
  mapGeocoderUrl: parsedEnv.data.MAP_GEOCODER_URL ?? 'https://photon.komoot.io/api/',
  mapWalkingRouteUrl: parsedEnv.data.MAP_WALKING_ROUTE_URL ?? 'https://routing.openstreetmap.de/routed-foot/route/v1/driving/',
  secureCookies: parsedEnv.data.NODE_ENV === 'production',
};
