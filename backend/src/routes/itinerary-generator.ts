import { Router } from 'express';
import { z } from 'zod';
import { generateItinerary, itineraryRequest } from '../ai/itinerary.ts';
import { findCatalogDestination, requireCatalogDestination } from '../destination-catalog.ts';
import { pool } from '../db.ts';
import { HttpError } from '../http-error.ts';
import { currentUserId, requireAuth } from '../middleware/auth.ts';
import { parseBody } from '../validation.ts';

export const itineraryGeneratorRouter = Router();
const activeRequests = new Set<string>();

function unavailableDestination(name: string) {
  return new HttpError(422, `Az úti célhoz („${name}”) nincs egyértelmű fényképes találat az Itinera katalógusában. Válassz elérhető helyet az Úti cél mező listájából.`);
}

itineraryGeneratorRouter.post('/', requireAuth, async (req, res) => {
  const { destinationSlug, ...input } = parseBody(itineraryRequest.extend({
    destinationSlug: z.string().trim().min(1).max(40).nullable().optional(),
  }), req.body);
  const userId = currentUserId(res);
  if (activeRequests.has(userId)) throw new HttpError(429, 'Már készül egy útiterved. Várd meg, amíg elkészül.');

  const controller = new AbortController();
  const abort = () => controller.abort();
  res.once('close', abort);
  activeRequests.add(userId);
  try {
    const destination = destinationSlug || input.destination
      ? requireCatalogDestination(await findCatalogDestination(pool, destinationSlug, input.destination))
      : undefined;
    const signal = AbortSignal.any([controller.signal, AbortSignal.timeout(90000)]);
    const result = await generateItinerary({ ...input, destination: destination?.name ?? null }, signal);
    if (controller.signal.aborted) return;
    const { plan } = result;
    if (plan === null) {
      const place = result.identifiedDestination;
      if (!destination && place && !await findCatalogDestination(pool, null, place.name, place.country)) {
        throw unavailableDestination(place.name);
      }
      throw new HttpError(422, result.clarification ?? 'Pontosítsd az utazás úti célját és időtartamát.');
    }
    const catalog = destination ?? await findCatalogDestination(pool, null, plan.destination, plan.country);
    if (!catalog) throw unavailableDestination(plan.destination);
    if (!controller.signal.aborted) res.json({ plan: { ...plan, destination: catalog.name, country: catalog.country, destinationSlug: catalog.slug } });
  } catch (error) {
    if (!controller.signal.aborted) throw error;
  } finally {
    activeRequests.delete(userId);
    res.off('close', abort);
  }
});
