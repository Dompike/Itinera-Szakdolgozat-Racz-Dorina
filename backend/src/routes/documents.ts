import { Router, type Request, type Response } from 'express';
import { z } from 'zod';
import { pool } from '../db.ts';
import { HttpError } from '../http-error.ts';
import { currentUserId } from '../middleware/auth.ts';
import { parseBody } from '../validation.ts';
import { decodeDocumentFile, documentFileSchema } from './document-file.ts';

export const documentsRouter = Router({ mergeParams: true });

const documentSchema = z.object({
  type: z.enum(['transport', 'stay', 'ticket', 'insurance', 'other']),
  title: z.string().trim().min(1).max(160),
  ref: z.string().trim().max(120),
  date: z.iso.date().or(z.literal('')),
  time: z.iso.time({ precision: -1 }).or(z.literal('')),
  note: z.string().trim().max(1200),
  file: documentFileSchema.optional(),
}).strict();

function uuid(value: unknown) {
  const result = z.uuid().safeParse(value);
  if (!result.success) throw new HttpError(404, 'A dokumentum nem található.');
  return result.data;
}

function notFound(): never {
  throw new HttpError(404, 'Az utazás vagy dokumentum nem található.');
}

documentsRouter.use((req, res, next) => {
  uuid(req.params.tripId);
  res.set('Cache-Control', 'private, no-store');
  next();
});

documentsRouter.get('/', async (req: Request, res) => {
  const { rows } = await pool.query(
    `SELECT COALESCE((
       SELECT jsonb_agg(jsonb_build_object('id', d.id, 'stayId', d.stay_id, 'type', d.kind, 'title', d.title,
         'ref', d.booking_ref, 'date', COALESCE(d.document_date::text, ''),
         'time', COALESCE(to_char(d.document_time, 'HH24:MI'), ''), 'note', d.note, 'fileName', d.file_name)
         ORDER BY d.id) FROM trip_documents d WHERE d.trip_id = t.id
     ), '[]'::jsonb) AS documents FROM trips t WHERE t.id = $1 AND t.owner_id = $2`,
    [req.params.tripId, currentUserId(res)],
  );
  if (!rows[0]) notFound();
  res.json(rows[0]);
});

documentsRouter.get('/:documentId/file', async (req: Request, res) => {
  const { rows: [file] } = await pool.query<{ file_name: string; file_type: string; file_data: Buffer }>(
    `SELECT d.file_name, d.file_type, d.file_data FROM trip_documents d JOIN trips t ON t.id = d.trip_id
     WHERE t.id = $1 AND t.owner_id = $2 AND d.id = $3 AND d.file_data IS NOT NULL`,
    [req.params.tripId, currentUserId(res), uuid(req.params.documentId)],
  );
  if (!file) notFound();
  res.attachment(file.file_name).type(file.file_type).set('X-Content-Type-Options', 'nosniff').send(file.file_data);
});

documentsRouter.post('/', saveDocument);
documentsRouter.patch('/:documentId', saveDocument);

async function saveDocument(req: Request, res: Response) {
  const input = parseBody(documentSchema, req.body);
  const file = input.file && decodeDocumentFile(input.file);
  const values = [req.params.tripId, currentUserId(res), input.type, input.title, input.ref,
    input.date || null, input.time || null, input.note, file?.name ?? null, file?.type ?? null, file?.bytes ?? null];
  const result = req.params.documentId === undefined
    ? await pool.query(
      `INSERT INTO trip_documents (trip_id, kind, title, booking_ref, document_date, document_time, note, file_name, file_type, file_data)
       SELECT id, $3, $4, $5, $6, $7, $8, $9, $10, $11 FROM trips WHERE id = $1 AND owner_id = $2`, values)
    : await pool.query(
      `UPDATE trip_documents d SET kind=$3, title=$4, booking_ref=$5, document_date=$6, document_time=$7, note=$8,
       file_name=COALESCE($9,d.file_name), file_type=COALESCE($10,d.file_type), file_data=COALESCE($11,d.file_data)
       FROM trips t WHERE t.id = $1 AND t.owner_id = $2 AND d.trip_id = t.id AND d.id = $12 AND d.stay_id IS NULL`,
      [...values, uuid(req.params.documentId)]);
  if (!result.rowCount) notFound();
  res.status(204).end();
}

documentsRouter.delete('/:documentId', async (req: Request, res) => {
  const { rowCount } = await pool.query(
    `DELETE FROM trip_documents d USING trips t WHERE t.id = $1 AND t.owner_id = $2 AND d.trip_id = t.id AND d.id = $3`,
    [req.params.tripId, currentUserId(res), uuid(req.params.documentId)],
  );
  if (!rowCount) notFound();
  res.status(204).end();
});
