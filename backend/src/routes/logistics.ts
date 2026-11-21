import { Router, type Request, type Response } from 'express';
import { z } from 'zod';
import { HttpError } from '../http-error.ts';
import { currentUserId } from '../middleware/auth.ts';
import { parseBody } from '../validation.ts';
import { decodeDocumentFile, documentFileSchema } from './document-file.ts';
import { insertExpense } from './expense-store.ts';
import { withTripEditor } from './trip-editor.ts';

export const logisticsRouter = Router({ mergeParams: true });

const money = z.number().min(0).max(9999999999.99);
const optionalText = (max: number) => z.string().trim().max(max).nullable();
const addExpense = z.boolean().default(false);
const transportTypes = ['flight', 'train', 'bus', 'car', 'ferry', 'local'] as const;
const transportNames = { flight: 'Repülő', train: 'Vonat', bus: 'Busz', car: 'Autó', ferry: 'Komp, hajó', local: 'Tömegközlekedés' };
const localDateTime = z.string().refine((value) => {
  const [date, time, extra] = value.split('T');
  return extra === undefined && z.iso.date().safeParse(date).success && z.iso.time().safeParse(time).success;
}, 'Érvénytelen dátum vagy időpont.');

const staySchema = z.object({
  name: z.string().trim().min(1).max(100),
  address: optionalText(200),
  checkIn: z.iso.date(),
  checkOut: z.iso.date(),
  bookingRef: optionalText(60),
  price: money,
  notes: optionalText(240),
  addExpense,
  file: documentFileSchema.optional(),
}).strict();

const transportSchema = z.object({
  transportType: z.enum(transportTypes),
  scope: z.enum(['journey', 'local']),
  fromPlace: z.string().trim().min(1).max(120),
  toPlace: z.string().trim().min(1).max(120),
  departAt: localDateTime,
  arriveAt: localDateTime.nullable(),
  bookingRef: optionalText(60),
  cost: money,
  notes: optionalText(240),
  addExpense,
}).strict();

const notesSchema = z.object({ notes: optionalText(1200) }).strict();

function parseBookingId(value: unknown): string {
  const result = z.uuid().safeParse(value);
  if (!result.success) throw new HttpError(404, 'A foglalás nem található.');
  return result.data;
}

logisticsRouter.patch('/notes', async (req, res) => {
  const { notes } = parseBody(notesSchema, req.body);
  await withTripEditor(req, res, async (client, tripId) => {
    await client.query('UPDATE trips SET notes = $2 WHERE id = $1', [tripId, notes || null]);
  });
  res.status(204).end();
});

logisticsRouter.post('/stays', saveStay);
logisticsRouter.patch('/stays/:bookingId', saveStay);
logisticsRouter.post('/transports', saveTransport);
logisticsRouter.patch('/transports/:bookingId', saveTransport);

async function saveStay(req: Request, res: Response) {
  const input = parseBody(staySchema, req.body);
  if (input.checkOut <= input.checkIn) throw new HttpError(400, 'A kijelentkezés a bejelentkezés utáni napon vagy később lehet.');
  const id = req.params.bookingId === undefined ? undefined : parseBookingId(req.params.bookingId);
  const file = input.file && decodeDocumentFile(input.file);
  await withTripEditor(req, res, async (client, tripId, _days, participantId, role) => {
    if (file && role !== 'owner') throw new HttpError(403, 'Dokumentumot csak az utazás tulajdonosa tölthet fel.');
    const saveFile = async (stayId: string) => {
      if (!file) return;
      await client.query(
        `INSERT INTO trip_documents (trip_id, stay_id, kind, title, file_name, file_type, file_data)
         VALUES ($1,$2,'stay',$3,$4,$5,$6)
         ON CONFLICT (stay_id) DO UPDATE SET file_name=$4, file_type=$5, file_data=$6`,
        [tripId, stayId, input.name, file.name, file.type, file.bytes],
      );
    };
    const values = [tripId, input.name, input.address, input.checkIn, input.checkOut, input.bookingRef, input.price, input.notes];
    if (id) {
      const { rowCount } = await client.query(
        `UPDATE stays SET name=$2,address=$3,check_in=$4,check_out=$5,booking_ref=$6,price=$7,notes=$8
         WHERE trip_id=$1 AND id=$9`, [...values, id],
      );
      if (!rowCount) throw new HttpError(404, 'A szállás nem található.');
      await saveFile(id);
      return;
    }
    const { rows } = await client.query<{ id: string }>(
      `INSERT INTO stays (trip_id,name,address,check_in,check_out,booking_ref,price,notes)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8) RETURNING id`, values,
    );
    const booking = rows[0];
    if (!booking) throw new Error('A szállás mentése sikertelen.');
    await saveFile(booking.id);
    if (input.addExpense && input.price > 0) {
      await insertExpense(client, {
        tripId, participantId, userId: currentUserId(res), stayId: booking.id,
        title: `Szállás: ${input.name}`.slice(0, 100), category: 'stay', amount: input.price,
        note: input.bookingRef ? `Foglalás: ${input.bookingRef}` : null,
      });
    }
  });
  res.status(204).end();
}

async function saveTransport(req: Request, res: Response) {
  const input = parseBody(transportSchema, req.body);
  // A jegyen szereplő helyi időpontokat időzóna-konverzió nélkül tároljuk.
  const normalizedTime = (value: string) => value.length === 16 ? `${value}:00` : value;
  if (input.arriveAt && normalizedTime(input.arriveAt) < normalizedTime(input.departAt)) {
    throw new HttpError(400, 'Az érkezés nem lehet korábban az indulásnál.');
  }
  const id = req.params.bookingId === undefined ? undefined : parseBookingId(req.params.bookingId);
  await withTripEditor(req, res, async (client, tripId, _days, participantId) => {
    const values = [tripId, input.transportType, input.scope, input.fromPlace, input.toPlace,
      input.departAt, input.arriveAt, input.bookingRef, input.cost, input.notes];
    if (id) {
      const { rowCount } = await client.query(
        `UPDATE transports SET transport_type=$2,scope=$3,from_place=$4,to_place=$5,
           depart_at=$6,arrive_at=$7,booking_ref=$8,cost=$9,notes=$10
         WHERE trip_id=$1 AND id=$11`, [...values, id],
      );
      if (!rowCount) throw new HttpError(404, 'A közlekedési tétel nem található.');
      return;
    }
    const { rows } = await client.query<{ id: string }>(
      `INSERT INTO transports (trip_id,transport_type,scope,from_place,to_place,depart_at,arrive_at,booking_ref,cost,notes)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10) RETURNING id`, values,
    );
    const booking = rows[0];
    if (!booking) throw new Error('A közlekedési tétel mentése sikertelen.');
    if (input.addExpense && input.cost > 0) {
      await insertExpense(client, {
        tripId, participantId, userId: currentUserId(res), transportId: booking.id,
        title: `${transportNames[input.transportType]}: ${input.fromPlace} – ${input.toPlace}`.slice(0, 100),
        category: 'transport', amount: input.cost, note: input.bookingRef,
      });
    }
  });
  res.status(204).end();
}

for (const table of ['stays', 'transports'] as const) {
  logisticsRouter.delete(`/${table}/:bookingId`, async (req, res) => {
    const id = parseBookingId(req.params.bookingId);
    await withTripEditor(req, res, async (client, tripId) => {
      const { rowCount } = await client.query(`DELETE FROM ${table} WHERE trip_id=$1 AND id=$2`, [tripId, id]);
      if (!rowCount) throw new HttpError(404, 'A foglalás nem található.');
    });
    res.status(204).end();
  });
}
