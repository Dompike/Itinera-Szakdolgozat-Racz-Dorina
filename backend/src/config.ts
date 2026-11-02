import type { SignOptions } from 'jsonwebtoken';

// A .env fájl betöltése a process.env-be (ha létezik). Éles környezetben a
// változókat általában a tárhely adja, ott a fájl hiányozhat.
try {
  process.loadEnvFile();
} catch {
  // nincs .env fájl – a környezeti változókat máshonnan kapjuk
}

function required(name: string): string {
  const value = process.env[name];
  if (!value) {
    throw new Error(`Hiányzó környezeti változó: ${name} (lásd: .env.example)`);
  }
  return value;
}

/** Az alkalmazás beállításai egy helyen, a környezeti változókból. */
export const config = {
  port: Number(process.env.PORT ?? 3000),
  databaseUrl: required('DATABASE_URL'),
  jwtSecret: required('JWT_SECRET'),
  jwtExpiresIn: (process.env.JWT_EXPIRES_IN ?? '7d') as NonNullable<SignOptions['expiresIn']>,
};
