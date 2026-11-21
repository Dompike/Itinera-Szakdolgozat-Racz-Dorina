import { Router } from 'express';
import { z } from 'zod';
import { pool } from '../db.ts';
import { HttpError } from '../http-error.ts';
import { currentUserId } from '../middleware/auth.ts';
import { coordinateLocation, findDestination, findPlace, recordedPoint, routingAttribution, walkingRoute, type MapPoint } from '../maps/providers.ts';

export const tripMapRouter = Router({ mergeParams: true });

type LocationRow = { latitude: number | null; longitude: number | null };
type ActivityRow = LocationRow & { id: string; location: string; day_number: number };
type Stop = { label: string; coordinate: MapPoint | null; status: 'found' | 'not-found' | 'unavailable' };

function stop(label: string, coordinate: MapPoint | null): Stop {
  return { label, coordinate, status: coordinate ? 'found' : 'not-found' };
}

tripMapRouter.get<{ tripId: string; dayNumber: string }>('/:dayNumber', async (req, res) => {
  const tripId = z.uuid().safeParse(req.params.tripId);
  const day = z.coerce.number().int().min(1).max(32767).safeParse(req.params.dayNumber === 'all' ? 1 : req.params.dayNumber);
  if (!tripId.success || !day.success) throw new HttpError(404, 'Az utazás napja nem található.');

  const { rows: [trip] } = await pool.query<LocationRow & { destination_name: string; country: string | null }>(
    `SELECT o.destination_name, COALESCE(NULLIF(o.country, ''), d.country) AS country, d.latitude, d.longitude
       FROM user_trip_access a JOIN trip_overview o ON o.id = a.trip_id
       LEFT JOIN destinations d ON d.id = o.destination_id
      WHERE a.user_id = $1 AND o.id = $2 AND $3 <= o.day_count`,
    [currentUserId(res), tripId.data, day.data],
  );
  if (!trip) throw new HttpError(404, 'Az utazás napja nem található.');

  const { rows: activities } = await pool.query<ActivityRow>(
    `SELECT id, location, latitude, longitude, day_number FROM activities
      WHERE trip_id = $1 AND ($2::smallint IS NULL OR day_number = $2)
      ORDER BY day_number, start_time, sort_order, id`,
    [tripId.data, req.params.dayNumber === 'all' ? null : day.data],
  );
  const coordinates = activities.map((activity) => recordedPoint(activity.latitude, activity.longitude) ??
    coordinateLocation(activity.location.trim()));
  const storedCenter = recordedPoint(trip.latitude, trip.longitude);
  const needsDestination = activities.length > 0 && coordinates.some((point) => point === undefined);
  const destination = !storedCenter && needsDestination
    ? await findDestination(trip.destination_name, trip.country).catch(() => null)
    : null;
  const center = storedCenter ?? destination?.point ?? null;
  const context = { center, country: trip.country, countryCode: destination?.countryCode };
  async function resolve(label: string): Promise<Stop> {
    try {
      const coordinate = coordinateLocation(label);
      if (coordinate !== undefined) return stop(label, coordinate);
      return stop(label, await findPlace(label, context));
    } catch {
      return { label, coordinate: null, status: 'unavailable' };
    }
  }

  async function resolveActivity(location: string, coordinate: MapPoint | null | undefined): Promise<Stop[]> {
    if (coordinate !== undefined) return [stop(location, coordinate)];
    const labels = location.split(/[;→\n]+/).map((label) => label.trim()).filter(Boolean);
    if (labels.length > 1) return Promise.all(labels.map(resolve));

    const names = location.split(/\s+és\s+/iu).map((label) => label.trim()).filter(Boolean);
    if (names.length < 2) return [await resolve(location)];
    try {
      // Egy létező, „és” kötőszót tartalmazó helynév egyetlen megálló marad.
      const exact = await findPlace(location, context, true);
      if (exact) return [stop(location, exact)];
    } catch {
      return [{ label: location, coordinate: null, status: 'unavailable' }];
    }
    return Promise.all(names.map(resolve));
  }

  const indicesByDay = new Map<number, number[]>();
  for (const [index, activity] of activities.entries()) {
    const indices = indicesByDay.get(activity.day_number) ?? [];
    indices.push(index);
    indicesByDay.set(activity.day_number, indices);
  }

  const points = [];
  const legs = [];
  for (const indices of indicesByDay.values()) {
    const dailyPoints = (await Promise.all(indices.map(async (index) => {
      const { id, location } = activities[index]!;
      const stops = await resolveActivity(location.trim(), coordinates[index]);
      return stops.map((point, stopIndex) => ({ ...point, id: `${id}:${stopIndex}`, activityId: id }));
    }))).flat();

    // Az összesített nézetben csak az azonos napon tervezett megállók között van útvonal.
    if (points.length > 0) legs.push(null);
    legs.push(...await Promise.all(dailyPoints.slice(1).map(async (to, index) => {
      const from = dailyPoints[index]!;
      if (!from.coordinate || !to.coordinate) return { status: 'missing-place' };
      return walkingRoute(from.coordinate, to.coordinate).catch(() => ({ status: 'unavailable' }));
    })));
    points.push(...dailyPoints);
  }

  res.set('Cache-Control', 'private, no-store').json({ center, points, legs, routingAttribution });
});
