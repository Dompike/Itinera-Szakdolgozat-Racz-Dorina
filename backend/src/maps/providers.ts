import { z } from 'zod';
import { config } from '../config.ts';

const point = z.tuple([z.number().min(-180).max(180), z.number().min(-85.051129).max(85.051129)]);
export type MapPoint = z.infer<typeof point>; // GeoJSON: longitude, latitude

const photonResponse = z.object({
  features: z.array(z.object({
    geometry: z.object({ coordinates: point }),
    properties: z.object({
      name: z.string().optional(),
      type: z.string(),
      osm_key: z.string().optional(),
      country: z.string().optional(),
      countrycode: z.string().optional(),
      street: z.string().optional(),
      housenumber: z.string().optional(),
    }),
  })),
});
type Place = z.infer<typeof photonResponse>['features'][number];

const routeResponse = z.object({
  code: z.literal('Ok'),
  routes: z.array(z.object({
    geometry: z.object({ type: z.literal('LineString'), coordinates: z.array(point).min(2) }),
    distance: z.number().nonnegative(),
    duration: z.number().nonnegative(),
  })).min(1),
});

export const routingAttribution = new URL(config.mapWalkingRouteUrl).hostname === 'routing.openstreetmap.de'
  ? 'OSRM · FOSSGIS' : 'OSRM';

function createProvider() {
  const cache = new Map<string, { expires: number; value: unknown }>();
  const pending = new Map<string, Promise<unknown>>();
  let lastStart = 0;
  let queue = Promise.resolve();
  let retryAfter = 0;

  return async function request(url: URL): Promise<unknown> {
    const key = url.href;
    const cached = cache.get(key);
    if (cached && cached.expires > Date.now()) return cached.value;
    const existing = pending.get(key);
    if (existing) return existing;
    if (pending.size >= 16 || retryAfter > Date.now()) throw new Error('Map provider unavailable');

    const slot = queue.then(async () => {
      if (retryAfter > Date.now()) throw new Error('Map provider unavailable');
      const wait = lastStart + 1050 - Date.now();
      if (wait > 0) await new Promise((resolve) => setTimeout(resolve, wait));
      if (retryAfter > Date.now()) throw new Error('Map provider unavailable');
      lastStart = Date.now();
    });
    queue = slot.catch(() => {});
    const task = (async () => {
      await slot;
      let data: unknown;
      try {
        const response = await fetch(url, {
          headers: { 'User-Agent': 'Itinera/0.1', 'Accept-Language': 'hu' },
          signal: AbortSignal.timeout(5500),
        });
        // OSRM küldhet 400-as választ olyan koordinátákra, amelyekhez nincs út.
        if (!response.ok && response.status !== 400) throw new Error('Invalid map provider response');
        data = await response.json();
      } catch (error) {
        retryAfter = Date.now() + 10_000;
        throw error;
      }
      if (cache.size >= 500) cache.delete(cache.keys().next().value!);
      cache.set(key, { expires: Date.now() + 24 * 60 * 60 * 1000, value: data });
      return data;
    })();
    pending.set(key, task);
    try {
      return await task;
    } finally {
      pending.delete(key);
    }
  };
}

const geocoding = createProvider();
const routing = createProvider();
const settlementTypes = new Set(['city', 'town', 'village', 'municipality']);
const broadTypes = new Set(['state', 'county', 'country', 'district', 'suburb']);
const destinationTypes = new Set([...settlementTypes, 'county', 'state', 'locality']);

function normalize(text: string) {
  return text.normalize('NFKD').replace(/\p{M}/gu, '').toLowerCase().replace(/[^\p{L}\p{N}]+/gu, ' ').trim();
}

function includesPhrase(text: string, phrase: string) {
  return Boolean(phrase) && ` ${text} `.includes(` ${phrase} `);
}

const countryNames = ['hu', 'en'].map((language) => new Intl.DisplayNames([language], { type: 'region' }));

function matchesCountry({ countrycode, country: localName }: Place['properties'], country: string) {
  return [localName, countrycode, ...(countrycode && /^[A-Z]{2}$/i.test(countrycode)
    ? countryNames.map((names) => names.of(countrycode))
    : [])].some((name) => name && normalize(name) === normalize(country));
}

function distanceBetween([lon1, lat1]: MapPoint, [lon2, lat2]: MapPoint) {
  const radians = Math.PI / 180;
  const h = Math.sin((lat2 - lat1) * radians / 2) ** 2 +
    Math.cos(lat1 * radians) * Math.cos(lat2 * radians) * Math.sin((lon2 - lon1) * radians / 2) ** 2;
  return 12_742 * Math.asin(Math.sqrt(Math.min(1, h)));
}

async function search(query: string, center?: MapPoint, language?: string) {
  const url = new URL(config.mapGeocoderUrl);
  url.searchParams.set('q', query);
  url.searchParams.set('limit', '10');
  if (language) url.searchParams.set('lang', language);
  if (center) {
    url.searchParams.set('lon', String(center[0]));
    url.searchParams.set('lat', String(center[1]));
    url.searchParams.set('zoom', '10');
    const [longitude, latitude] = center;
    const latSpan = 0.32;
    const lonSpan = latSpan / Math.cos(latitude * Math.PI / 180);
    const west = longitude - lonSpan;
    const east = longitude + lonSpan;
    if (west >= -180 && east <= 180) {
      url.searchParams.set('bbox', [west, latitude - latSpan, east, latitude + latSpan].join(','));
    }
  }
  return photonResponse.parse(await geocoding(url)).features;
}

export function recordedPoint(latitude: number | string | null, longitude: number | string | null): MapPoint | null {
  if (latitude == null || longitude == null) return null;
  const parsed = point.safeParse([Number(longitude), Number(latitude)]);
  return parsed.success ? parsed.data : null;
}

export function coordinateLocation(location: string): MapPoint | null | undefined {
  const parts = location.match(/^(-?\d+(?:\.\d+)?)\s*,\s*(-?\d+(?:\.\d+)?)$/);
  return parts ? recordedPoint(parts[1]!, parts[2]!) : undefined;
}

export async function findDestination(name: string, country: string | null) {
  const filterDestinations = (places: Place[]) => places.filter((item) =>
    destinationTypes.has(item.properties.type) && (!country || matchesCountry(item.properties, country)),
  );
  let candidates = filterDestinations(await search(name));
  const coastalTown = name.replace(/[- ]part$/iu, '').trim();
  if (!candidates.length && coastalTown && coastalTown !== name) {
    candidates = filterDestinations(await search(coastalTown))
      .filter((item) => normalize(item.properties.name ?? '') === normalize(coastalTown));
  }
  const first = candidates[0];
  if (!first || (!country && candidates.some((item) =>
    item.properties.countrycode !== first.properties.countrycode &&
    normalize(item.properties.name ?? '') === normalize(first.properties.name ?? ''),
  ))) return null;
  return { point: first.geometry.coordinates, countryCode: first.properties.countrycode };
}

export async function findPlace(location: string, context: {
  center: MapPoint | null;
  country: string | null;
  countryCode?: string;
}, exactOnly = false) {
  const query = normalize(location);
  const { center, country, countryCode } = context;
  if (!query || (!center && !country && !countryCode)) return null;
  const exactMatches = (places: Place[]) => places.filter(({ geometry, properties }) => {
    if (broadTypes.has(properties.type) || (center && distanceBetween(center, geometry.coordinates) > 35) ||
        (countryCode ? properties.countrycode !== countryCode : country && !matchesCountry(properties, country))) return false;
    const name = normalize(properties.name ?? '');
    if (name === query) return true;
    if (exactOnly || settlementTypes.has(properties.type)) return false;
    const street = normalize(properties.street ?? '');
    const number = normalize(properties.housenumber ?? '');
    if (street && number && includesPhrase(query, `${street} ${number}`)) return true;
    return Boolean(center) && !/\d/.test(query) && (includesPhrase(query, name) || includesPhrase(name, query));
  });
  let matches = exactMatches(await search(location, center ?? undefined));
  if (matches.length === 0) matches = exactMatches(await search(location, center ?? undefined, 'en'));
  // Egy pontos településnév mellett az azonos nevű megállók és a környék utcái melléktalálatok.
  const settlements = matches.filter((match) => settlementTypes.has(match.properties.type));
  const candidates = settlements.length > 0 ? settlements : matches;
  const first = candidates.find((match) => match.properties.osm_key !== 'highway') ?? candidates[0];
  if (!first || candidates.some((match) => distanceBetween(first.geometry.coordinates, match.geometry.coordinates) > 1)) return null;
  return first.geometry.coordinates;
}

export async function walkingRoute(from: MapPoint, to: MapPoint) {
  if (from[0] === to[0] && from[1] === to[1]) return { status: 'same-place' } as const;
  const url = new URL(`${config.mapWalkingRouteUrl.replace(/\/$/, '')}/${from.join(',')};${to.join(',')}`);
  url.search = new URLSearchParams({ overview: 'full', geometries: 'geojson', radiuses: '150;150' }).toString();
  const response = await routing(url);
  if (z.object({ code: z.enum(['NoRoute', 'NoSegment']) }).safeParse(response).success) return { status: 'no-route' } as const;
  const route = routeResponse.parse(response).routes[0]!;
  return { status: 'found', line: route.geometry.coordinates, meters: route.distance, seconds: route.duration } as const;
}
