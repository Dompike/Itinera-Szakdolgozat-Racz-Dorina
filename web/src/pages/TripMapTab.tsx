import { Fragment, lazy, Suspense, useEffect, useState } from 'react';
import { ApiError } from '../api/client.ts';
import { getTripDayMap, type DayMapData, type MapLeg } from '../api/tripMap.ts';
import type { TripDetail, TripDetailActivity } from '../api/trips.ts';
import { Icon } from '../components/Graphics.tsx';
import { EmptyState } from '../components/Panels.tsx';
import { activityCategories, activityMinutes, activityTime } from '../utils/activities.ts';

const MiniMap = lazy(() => import('./TripMiniMap.tsx'));
const distanceFormat = new Intl.NumberFormat('hu-HU', { maximumFractionDigits: 1 });
const dateFormat = new Intl.DateTimeFormat('hu-HU', { month: 'short', day: 'numeric', weekday: 'long' });

type MapTabProps = {
  detail: TripDetail;
  onOpenItinerary: (day: number, activityId?: string) => void;
};

export function TripMapTab({ detail, todayDay, onOpenItinerary }: MapTabProps & { todayDay?: number }) {
  const { trip, activities } = detail;
  const [day, setDay] = useState(todayDay ?? 0);
  const days = Array.from({ length: trip.dayCount + 1 }, (_, index) => index);

  return <section className="stack trip-map" aria-label="Térkép">
    {activities.length > 0 && <div className="filter-chips" role="group" aria-label="Nap kiválasztása">
      {days.map((number) => <button className={`filter-chip${day === number ? ' is-active' : ''}`}
        key={number} type="button" aria-pressed={day === number} onClick={() => setDay(number)}>
        {number === 0 ? 'Összes nap' : `${number}. nap`}
      </button>)}
    </div>}
    <TripDayMap key={day} day={day} detail={detail} onOpenItinerary={onOpenItinerary} />
  </section>;
}

function TripDayMap({ detail, day, onOpenItinerary }: MapTabProps & { day: number }) {
  const { trip, activities, dayTitles } = detail;
  const tripId = trip.id;
  const visibleActivities = day === 0 ? activities : activities.filter((activity) => activity.dayNumber === day);
  const [data, setData] = useState<DayMapData>();
  const [error, setError] = useState('');
  const [attempt, setAttempt] = useState(0);
  const [selection, setSelection] = useState<string | null>();
  const hasActivities = visibleActivities.length > 0;

  useEffect(() => {
    if (!hasActivities) return;
    const controller = new AbortController();
    getTripDayMap(tripId, day, controller.signal).then(
      (result) => { if (!controller.signal.aborted) setData(result); },
      (cause: unknown) => {
        if (!controller.signal.aborted) setError(cause instanceof ApiError ? cause.message : 'A térkép nem tölthető be.');
      },
    );
    return () => controller.abort();
  }, [tripId, day, hasActivities, attempt]);

  function retry() {
    setError('');
    setData(undefined);
    setAttempt((count) => count + 1);
  }

  const itineraryHref = `#/trips/${tripId}/itinerary`;
  if (!hasActivities) return <div className="card">
    <EmptyState compact heading="h3" art={<Icon name="map" />}
      title={day === 0 ? 'Még nincs program ehhez az utazáshoz' : 'Erre a napra még nincs program'}
      actions={<a className="btn btn--secondary btn--sm" href={itineraryHref} onClick={() => onOpenItinerary(day)}>
        <Icon name="calendar" className="icon icon--sm" />Napi útiterv megnyitása
      </a>} />
  </div>;

  const activitiesById = new Map(visibleActivities.map((activity) => [activity.id, activity]));
  const stops = data
    ? data.points.map((point) => ({ id: point.id, label: point.label, point, activity: activitiesById.get(point.activityId) }))
    : visibleActivities.map((activity) => ({ id: `${activity.id}:0`, label: activity.location, point: undefined, activity }));
  const points = stops.flatMap(({ id, label, point, activity }, index) => point?.coordinate
    ? [{ id, coordinate: point.coordinate, number: index + 1, label: [label, activity?.title !== label ? activity?.title : null].filter(Boolean).join(' · ') }]
    : []);
  const selectedId = selection === undefined && data ? points[0]?.id ?? stops[0]?.id : selection ?? undefined;
  const selectedIndex = stops.findIndex((stop) => stop.id === selectedId);
  const selected = stops[selectedIndex];
  const selectedLeg = data?.legs[selectedIndex - 1];
  const routes = data?.legs.filter((leg) => leg !== null) ?? [];
  const unavailable = data?.points.some((item) => item.status === 'unavailable') ||
    routes.some((leg) => leg.status === 'unavailable');
  const fallback = <p className="trip-map__placeholder" role="status">Térkép betöltése…</p>;

  return <div className="map-layout">
    <section className="map-card" aria-label={day === 0 ? 'Az utazás térképe' : `${day}. nap térképe`}>
      {error ? <div className="trip-map__placeholder" role="alert"><p>{error}</p>
        <button className="btn btn--secondary btn--sm" type="button" onClick={retry}>Újrapróbálás</button>
      </div> : !data ? fallback : <>
        {points.length || data.center ? <Suspense fallback={fallback}>
          <MiniMap points={points} center={data.center} legs={routes} selectedId={selectedId} onSelect={(id) => setSelection(id ?? null)}
            routingAttribution={data.routingAttribution} />
        </Suspense> : <p className="trip-map__placeholder">A kiválasztott programokhoz nincs megjeleníthető helyszín.</p>}
        {unavailable && <div className="trip-map__notice" role="status">
          A térképes szolgáltatás egyes adatokat most nem tudott betölteni.
          <button className="btn btn--ghost btn--sm" type="button" onClick={retry}>Újrapróbálás</button>
        </div>}
      </>}
      {selected && <PlaceDetails
        number={selectedIndex + 1} label={selected.label} activity={selected.activity} startDate={trip.startDate}
        coordinates={selected.point?.coordinate} destination={trip.destinationName} leg={selectedLeg}
        itineraryHref={itineraryHref} onOpenItinerary={onOpenItinerary} />}
    </section>
    <section className="panel">
      <header className="panel__head">
        <h3 className="panel__title">{day === 0 ? 'Összes helyszín' : `${day}. nap helyszínei`}</h3>
        <span className="chip">{stops.length} hely</span>
      </header>
      <ol className="place-list">
        {stops.map(({ id, label, point, activity }, index) => {
          const selected = selectedId === id;
          const dayNumber = activity?.dayNumber;
          const groupStart = day === 0 && dayNumber !== undefined && dayNumber !== stops[index - 1]?.activity?.dayNumber;
          return <Fragment key={id}>
            {groupStart && <li className="place-day">
              {`${dayNumber}. nap`}{dayTitles[dayNumber] && ` · ${dayTitles[dayNumber]}`}
            </li>}
            <li>
              <button type="button" className={`place-item${selected ? ' is-selected' : ''}`}
                aria-pressed={selected} onClick={() => setSelection(id)}>
                <span className="place-item__num" aria-hidden="true">{index + 1}</span>
                <span className="place-item__text">
                  <span className="place-item__title">{activity?.title ?? label}</span>
                  <span className="place-item__sub">{[activity?.startTime.slice(0, 5), label].filter(Boolean).join(' · ')}</span>
                  {point?.status === 'not-found' && <span className="place-item__sub">Pontosabb cím vagy koordináta szükséges.</span>}
                  {point?.status === 'unavailable' && <span className="place-item__sub">A helykeresés most nem érhető el.</span>}
                </span>
              </button>
            </li>
          </Fragment>;
        })}
      </ol>
    </section>
  </div>;
}

function PlaceDetails({ number, label, activity, startDate, coordinates, destination, leg, itineraryHref, onOpenItinerary }: {
  number: number;
  label: string;
  activity?: TripDetailActivity;
  startDate: string;
  coordinates?: DayMapData['center'];
  destination: string;
  leg?: MapLeg | null;
  itineraryHref: string;
  onOpenItinerary: MapTabProps['onOpenItinerary'];
}) {
  const day = activity?.dayNumber;
  const date = new Date(`${startDate}T00:00:00`);
  if (day) date.setDate(date.getDate() + day - 1);
  const category = activity && (activityCategories[activity.category] ?? activityCategories.sight);
  const time = activity && `${activity.startTime.slice(0, 5)}–${activityTime(activityMinutes(activity.startTime) + activity.durationMin)}`;
  const query = coordinates ? `${coordinates[1]},${coordinates[0]}` : `${label}, ${destination}`;

  return <div className="map-detail">
    <p className="eyebrow">{number}. helyszín{day && ` · ${day}. nap · ${dateFormat.format(date)}`}</p>
    <h3 className="map-detail__title">{activity?.title ?? label}</h3>
    <div className="map-detail__meta">
      <span className="chip"><Icon name="pin" />{label}</span>
      {time && <span className="chip"><Icon name="clock" />{time}</span>}
      {category && <span className="chip"><Icon name={category.icon} />{category.label}</span>}
    </div>
    {activity?.note && <p className="map-detail__note">{activity.note}</p>}
    {leg && <p className="map-detail__note">{legLabel(leg)}</p>}
    <div className="button-row">
      {activity && <a className="btn btn--secondary btn--sm" href={itineraryHref}
        onClick={() => onOpenItinerary(activity.dayNumber, activity.id)}>
        <Icon name="calendar" className="icon icon--sm" />Megnyitás az útitervben
      </a>}
      <a className="btn btn--ghost btn--sm" target="_blank" rel="noopener noreferrer"
        href={`https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(query)}`}>
        <Icon name="map" className="icon icon--sm" />Keresés a Google Térképen
      </a>
    </div>
  </div>;
}

function legLabel(leg: MapLeg) {
  switch (leg.status) {
    case 'found': {
      const distance = leg.meters < 1000 ? `${Math.round(leg.meters)} m` : `${distanceFormat.format(leg.meters / 1000)} km`;
      return `Gyalog · ${distance} · kb. ${Math.max(1, Math.round(leg.seconds / 60))} perc`;
    }
    case 'no-route': return 'Nincs elérhető gyalogos útvonal';
    case 'unavailable': return 'A gyalogos útvonal nem tölthető be';
    case 'same-place': return 'Azonos helyszín';
    case 'missing-place': return 'Az útvonalhoz pontos helyszín kell';
  }
}
