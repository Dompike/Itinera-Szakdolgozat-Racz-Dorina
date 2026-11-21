import { z } from 'zod';
import { HttpError } from '../http-error.ts';

const maxFileSize = 5 * 1024 * 1024;
export const documentFileSchema = z.object({
  name: z.string().trim().min(1).max(240).refine((name) => !/[\p{Cc}/\\]/u.test(name)),
  data: z.base64().max(Math.ceil(maxFileSize / 3) * 4),
}).strict();

export function decodeDocumentFile(file: z.infer<typeof documentFileSchema>) {
  const bytes = Buffer.from(file.data, 'base64');
  if (bytes.length > maxFileSize) throw new HttpError(413, 'A fájl legfeljebb 5 MB lehet.');
  const hex = bytes.subarray(0, 8).toString('hex');
  const text = bytes.subarray(0, 12).toString('ascii');
  const type = text.startsWith('%PDF-') ? 'application/pdf'
    : hex.startsWith('ffd8ff') ? 'image/jpeg'
    : hex === '89504e470d0a1a0a' ? 'image/png'
    : /^GIF8[79]a/.test(text) ? 'image/gif'
    : text.startsWith('RIFF') && text.slice(8) === 'WEBP' ? 'image/webp'
    : null;
  if (!type) throw new HttpError(400, 'PDF, JPEG, PNG, GIF vagy WebP fájlt válassz.');
  return { name: file.name, type, bytes };
}
