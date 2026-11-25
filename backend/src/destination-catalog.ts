import type { PoolClient } from 'pg';
import { pool } from './db.ts';
import { HttpError } from './http-error.ts';

export type CatalogDestination = { id: string; slug: string; name: string; country: string };

export const catalogDestinationRequired = 'Válassz egy fényképes úti célt az Itinera katalógusából.';

function destinationKey(text: string) {
  return text.normalize('NFD').replace(/\p{M}/gu, '').trim().toLowerCase().replace(/[\s-]+/g, ' ');
}

const aliases: Readonly<Record<string, string>> = {
  dolomites: 'dolomitok',
  dolomiti: 'dolomitok',
  'high tatras': 'magas tatra',
  'vysoke tatry': 'magas tatra',
  plitvice: 'plitvicei tavak',
  'plitvice lakes': 'plitvicei tavak',
};

export async function findCatalogDestination(db: typeof pool | PoolClient, slug?: string | null, name?: string | null, country?: string | null) {
  if (!slug && !name) return undefined;
  const { rows } = await db.query<CatalogDestination>(
    `SELECT id, slug, name, country FROM destinations
      WHERE NULLIF(btrim(image_ref), '') IS NOT NULL AND ($1::text IS NULL OR slug = $1)`,
    [slug ?? null],
  );
  if (slug) return rows[0];

  const key = destinationKey(name ?? '');
  const canonical = Object.hasOwn(aliases, key) ? aliases[key] : key;
  const nameMatches = rows.filter((row) => destinationKey(row.name) === canonical);
  if (nameMatches.length === 1) return nameMatches[0];
  if (nameMatches.length > 1) {
    const countryMatches = nameMatches.filter((row) => destinationKey(row.country) === destinationKey(country ?? ''));
    return countryMatches.length === 1 ? countryMatches[0] : undefined;
  }
  const alternateMatches = rows.filter((row) => {
    const labels = [row.name, row.slug];
    return labels.some((label) => [label, `${label}, ${row.country}`, `${label} (${row.country})`]
      .some((variant) => destinationKey(variant) === canonical));
  });
  return alternateMatches.length === 1 ? alternateMatches[0] : undefined;
}

export function requireCatalogDestination(destination: CatalogDestination | undefined) {
  if (!destination) throw new HttpError(400, catalogDestinationRequired, { fields: { destination: [catalogDestinationRequired] } });
  return destination;
}
