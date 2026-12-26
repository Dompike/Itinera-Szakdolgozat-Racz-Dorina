import type { PoolClient } from 'pg';
import { pool } from './db.ts';
import { HttpError } from './http-error.ts';

export type CatalogDestination = { id: string; slug: string; name: string; country: string };

export const catalogDestinationRequired = 'Válassz egy fényképes úti célt az Itinera katalógusából.';

function destinationKey(text: string) {
  return text.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase()
    .replace(/['’]/g, '').replace(/[^\p{L}\p{N}]+/gu, ' ').trim();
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
  const matches = nameMatches.length ? nameMatches : rows.filter((row) => {
    const rowCountry = destinationKey(row.country);
    return [row.name, row.slug].some((label) => {
      const labelKey = destinationKey(label);
      return labelKey === canonical || `${labelKey} ${rowCountry}` === canonical;
    });
  });
  if (matches.length === 1) return matches[0];
  const countryKey = destinationKey(country ?? '');
  const countryMatches = matches.filter((row) => destinationKey(row.country) === countryKey);
  return countryMatches.length === 1 ? countryMatches[0] : undefined;
}

export function requireCatalogDestination(destination: CatalogDestination | undefined) {
  if (!destination) throw new HttpError(400, catalogDestinationRequired, { fields: { destination: [catalogDestinationRequired] } });
  return destination;
}
