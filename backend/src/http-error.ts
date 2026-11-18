/**
 * Szándékosan dobott hiba, amely HTTP-állapotkódot is hordoz.
 * Példa: `throw new HttpError(404, 'Az utazás nem található.')`
 * A hibakezelő köztes réteg (middleware/error-handler.ts) alakítja válasszá.
 */
export class HttpError extends Error {
  readonly status: number;
  readonly details?: Record<string, unknown>;

  constructor(status: number, message: string, details?: Record<string, unknown>) {
    super(message);
    this.status = status;
    this.details = details;
  }
}
