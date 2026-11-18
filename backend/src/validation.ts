import { z } from 'zod';
import { HttpError } from './http-error.ts';

export function parseBody<T extends z.ZodType>(schema: T, value: unknown): z.output<T> {
  const result = schema.safeParse(value);
  if (!result.success) {
    throw new HttpError(400, 'Hibás adatok.', { fields: z.flattenError(result.error).fieldErrors });
  }
  return result.data;
}
