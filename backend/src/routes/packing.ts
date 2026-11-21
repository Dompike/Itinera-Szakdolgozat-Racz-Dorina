import { Router, type Request } from 'express';
import jwt from 'jsonwebtoken';
import type { Pool, PoolClient } from 'pg';
import { z } from 'zod';
import { config } from '../config.ts';
import { HttpError } from '../http-error.ts';
import { parseBody } from '../validation.ts';
import { withTripEditor } from './trip-editor.ts';

export const packingRouter = Router({ mergeParams: true });

const groupCode = z.enum(['docs', 'clothes', 'toiletries', 'tech', 'other']);
const itemInput = z.object({ label: z.string().trim().min(1).max(60), groupCode }).strict();
const undoPayload = z.object({
  tripId: z.uuid(),
  id: z.uuid(),
  label: z.string(),
  groupCode: z.string(),
  isPacked: z.boolean(),
  isAi: z.boolean(),
  sortOrder: z.number().int(),
  createdAt: z.iso.datetime(),
});
const undoAudience = 'packing:undo';
const itemColumns = `id, label, group_code AS "groupCode", is_packed AS "isPacked", is_ai AS "isAi", sort_order AS "sortOrder"`;

type PackingItem = Omit<z.infer<typeof undoPayload>, 'tripId' | 'createdAt'>;
type Suggestion = [z.infer<typeof groupCode>, string];
type PackingTrip = { month: number; country: string | null; type: string; travelers: number };

export async function readPacking(db: Pool | PoolClient, tripId: string) {
  const { rows } = await db.query<PackingItem>(
    `SELECT ${itemColumns} FROM packing_items WHERE trip_id = $1 ORDER BY sort_order, created_at, id`, [tripId],
  );
  return rows;
}

function normalizedLabel(label: string) {
  return label.trim().toLocaleLowerCase('hu').normalize('NFD').replace(/[\u0300-\u036f]/g, '');
}

function suggestions({ month, country, type, travelers }: PackingTrip, days: number): Suggestion[] {
  const items: Suggestion[] = [
    ['docs', 'Útlevél vagy személyi igazolvány'], ['docs', 'Utasbiztosítás adatai'], ['docs', 'Bankkártya és kevés készpénz'],
    ['tech', 'Telefontöltő'], ['tech', 'Powerbank'], ['toiletries', 'Fogkefe, fogkrém'], ['toiletries', 'Gyógyszerek, sebtapasz'],
  ];
  if ([12, 1, 2].includes(month)) items.push(['clothes', 'Meleg kabát'], ['clothes', 'Sapka, sál, kesztyű'], ['clothes', 'Aláöltözet']);
  else if ([6, 7, 8].includes(month)) items.push(['toiletries', 'Naptej (SPF 50)'], ['clothes', 'Napszemüveg és kalap'], ['clothes', 'Könnyű, szellős ruhák']);
  else items.push(['clothes', 'Réteges öltözet, vékony pulóver'], ['other', 'Összecsukható esernyő']);

  if (type === 'beach') items.push(['clothes', 'Fürdőruha'], ['other', 'Strandtörölköző'], ['tech', 'Vízálló telefontok']);
  else if (type === 'nature') items.push(['clothes', 'Túrabakancs'], ['clothes', 'Esőkabát'], ['other', 'Kulacs'], ['other', 'Kis hátizsák']);
  else items.push(['clothes', 'Kényelmes sétacipő'], ['other', 'Kulacs']);

  const countryName = normalizedLabel(country ?? '');
  if (countryName === 'olaszorszag' && ['culture', 'city', 'romantic'].includes(type)) {
    items.push(['clothes', 'Vállat és térdet takaró ruha a templomokhoz']);
  }
  if (countryName === 'svajc') items.push(['tech', 'Úti adapter (svájci J típusú aljzat)']);
  if (days >= 6) items.push(['toiletries', 'Utazó mosószer']);
  if (travelers >= 3) items.push(['other', 'Közös elsősegélycsomag']);
  return items;
}

function itemId(req: Request) {
  const id = z.uuid().safeParse(req.params.itemId);
  if (!id.success) throw new HttpError(404, 'A tétel nem található.');
  return id.data;
}

function hasLabel(items: PackingItem[], label: string) {
  const normalized = normalizedLabel(label);
  return items.some((item) => normalizedLabel(item.label) === normalized);
}

const duplicateMessage = 'Ez a tétel már szerepel a listán.';

async function appendItems(client: PoolClient, tripId: string, items: Suggestion[], isAi: boolean) {
  if (!items.length) return;
  await client.query(
    `INSERT INTO packing_items (trip_id, group_code, label, is_ai, sort_order)
     SELECT $1, item.group_code, item.label, $4,
            LEAST((SELECT COALESCE(MAX(sort_order), -1) FROM packing_items WHERE trip_id = $1) + item.position, 32767)
       FROM unnest($2::varchar[], $3::varchar[]) WITH ORDINALITY AS item(group_code, label, position)`,
    [tripId, items.map(([group]) => group), items.map(([, label]) => label), isAi],
  );
}

packingRouter.post('/', async (req, res) => {
  const input = parseBody(itemInput, req.body);
  const packing = await withTripEditor(req, res, async (client, tripId) => {
    if (hasLabel(await readPacking(client, tripId), input.label)) throw new HttpError(409, duplicateMessage);
    await appendItems(client, tripId, [[input.groupCode, input.label]], false);
    return readPacking(client, tripId);
  });
  res.status(201).json({ packing });
});

packingRouter.post('/suggestions', async (req, res) => {
  const result = await withTripEditor(req, res, async (client, tripId, days) => {
    const { rows: [trip] } = await client.query<PackingTrip>(
      `SELECT EXTRACT(MONTH FROM start_date)::int AS month, country, trip_type AS type, travelers FROM trips WHERE id = $1`, [tripId],
    );
    if (!trip) throw new HttpError(404, 'Az utazás nem található.');
    const packing = await readPacking(client, tripId);
    const existing = new Set(packing.map((item) => normalizedLabel(item.label)));
    const items = suggestions(trip, days).filter(([, label]) => !existing.has(normalizedLabel(label)));
    await appendItems(client, tripId, items, true);
    return { packing: items.length ? await readPacking(client, tripId) : packing, added: items.length };
  });
  res.json(result);
});

packingRouter.post('/restore', async (req, res) => {
  const { undoToken } = parseBody(z.object({ undoToken: z.string().min(1).max(4000) }).strict(), req.body);
  let payload: unknown;
  try {
    payload = jwt.verify(undoToken, config.jwtSecret, { algorithms: ['HS256'], audience: undoAudience });
  } catch {
    throw new HttpError(400, 'A törlés már nem vonható vissza.');
  }
  const item = undoPayload.safeParse(payload);
  if (!item.success) throw new HttpError(400, 'A törlés már nem vonható vissza.');

  const packing = await withTripEditor(req, res, async (client, tripId) => {
    const { id, label, groupCode, isPacked, isAi, sortOrder, createdAt } = item.data;
    if (item.data.tripId !== tripId) throw new HttpError(400, 'A törlés már nem vonható vissza.');
    const items = await readPacking(client, tripId);
    if (items.some((existing) => existing.id === id)) return items;
    if (hasLabel(items, label)) throw new HttpError(409, duplicateMessage);
    await client.query(
      `INSERT INTO packing_items (id, trip_id, label, group_code, is_packed, is_ai, sort_order, created_at)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8)`, [id, tripId, label, groupCode, isPacked, isAi, sortOrder, createdAt],
    );
    return readPacking(client, tripId);
  });
  res.json({ packing });
});

packingRouter.patch('/:itemId', async (req, res) => {
  const id = itemId(req);
  const { isPacked } = parseBody(z.object({ isPacked: z.boolean() }).strict(), req.body);
  const packing = await withTripEditor(req, res, async (client, tripId) => {
    const { rowCount } = await client.query(
      `UPDATE packing_items SET is_packed = $3 WHERE id = $1 AND trip_id = $2`, [id, tripId, isPacked],
    );
    if (!rowCount) throw new HttpError(404, 'A tétel nem található.');
    return readPacking(client, tripId);
  });
  res.json({ packing });
});

packingRouter.delete('/:itemId', async (req, res) => {
  const id = itemId(req);
  const result = await withTripEditor(req, res, async (client, tripId) => {
    const { rows: [item] } = await client.query<PackingItem & { createdAt: string }>(
      `DELETE FROM packing_items WHERE id = $1 AND trip_id = $2
       RETURNING ${itemColumns}, to_char(created_at AT TIME ZONE 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS.US"Z"') AS "createdAt"`,
      [id, tripId],
    );
    if (!item) throw new HttpError(404, 'A tétel nem található.');
    const undoToken = jwt.sign({ ...item, tripId }, config.jwtSecret, { audience: undoAudience, expiresIn: '1m' });
    return { packing: await readPacking(client, tripId), undoToken };
  });
  res.json(result);
});
