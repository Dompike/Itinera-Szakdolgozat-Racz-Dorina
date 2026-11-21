import { destinationImageUrl } from '../utils/destinationImage.ts';
import { EmptyState } from '../components/Panels.tsx';
import { useState } from 'react';
import { deleteTrip, setTripFavorite } from '../api/trips.ts';
import { type Trip } from '../api/trips.ts';
import { Icon, Doodle } from '../components/Graphics.tsx';

export function TripsPage({ trips, onTripsUpdated }: { trips: Trip[]; onTripsUpdated: (trips: Trip[]) => void }) {
  const [search, setSearch] = useState('');
  const [filter, setFilter] = useState<'all' | Trip['status']>('all');
  const [sort, setSort] = useState('date-asc');

  const counts = {
    all: trips.length,
    upcoming: trips.filter((trip) => trip.status === 'upcoming').length,
    ongoing: trips.filter((trip) => trip.status === 'ongoing').length,
    completed: trips.filter((trip) => trip.status === 'completed').length,
  };

  const normalizedSearch = search.trim().toLocaleLowerCase('hu');
  let filteredTrips = trips.filter((trip) => filter === 'all' || trip.status === filter);
  if (normalizedSearch) {
    filteredTrips = filteredTrips.filter((trip) =>
      `${trip.name} ${trip.destinationName} ${trip.country ?? ''}`.toLocaleLowerCase('hu').includes(normalizedSearch),
    );
  }
  const toHuf = (trip: Trip) => Number(trip.budgetHuf);
  filteredTrips = [...filteredTrips].sort((a, b) => {
    if (sort === 'date-desc') return b.startDate.localeCompare(a.startDate);
    if (sort === 'name') return a.name.localeCompare(b.name, 'hu');
    if (sort === 'budget') return toHuf(b) - toHuf(a);
    return a.startDate.localeCompare(b.startDate);
  });

  const formatRange = (trip: Trip) => {
    const start = new Intl.DateTimeFormat('hu-HU', { year: 'numeric', month: 'long', day: 'numeric' }).format(new Date(`${trip.startDate}T00:00:00`));
    const end = new Intl.DateTimeFormat('hu-HU', { month: 'long', day: 'numeric' }).format(new Date(`${trip.endDate}T00:00:00`));
    return `${start}–${end}`;
  };

  const tripImage = (trip: Trip) => trip.imageRef
    ?? (trip.destinationName === 'Prága'
      ? 'https://images.unsplash.com/photo-1519677100203-a0e668c92439'
      : trip.destinationName === 'Róma'
        ? 'https://images.unsplash.com/photo-1552832230-c0197dd311b5'
        : trip.destinationName === 'Párizs'
          ? 'https://images.unsplash.com/photo-1502602898657-3e91760cbb34'
          : trip.destinationName === 'Barcelona'
            ? 'https://images.unsplash.com/photo-1583422409516-2895a77efded'
            : trip.destinationName === 'Amalfi-part'
              ? 'https://images.unsplash.com/photo-1612698093158-e07ac200d44e'
              : 'https://images.unsplash.com/photo-1506905925346-21bda4d32df4');

  const toggleFavorite = async (trip: Trip) => {
    await setTripFavorite(trip.id, !trip.favorite);
    onTripsUpdated(trips.map((item) => item.id === trip.id ? { ...item, favorite: !item.favorite } : item));
  };

  const removeTrip = async (trip: Trip) => {
    if (!window.confirm(`Biztosan törölöd ezt az utazást: ${trip.name}?`)) return;
    await deleteTrip(trip.id);
    onTripsUpdated(trips.filter((item) => item.id !== trip.id));
  };

  return (
    <section className="view" data-view="trips">
      <header className="view-head">
        <div><p className="eyebrow">Utazásaim</p><h1 className="view-title">Minden utazásod egy helyen</h1><p className="view-sub">Keress, szűrj és rendezz. Egy kártyára kattintva megnyílik az utazás részletes terve.</p></div>
        <button type="button" className="btn btn--primary" onClick={() => window.location.hash = '#/trips/new'}><Icon name="plus" className="icon icon--sm" />Új utazás</button>
        <Doodle name="suitcase" className="doodle view-head__doodle" />
      </header>

      <div className="toolbar">
        <label className="search-field" htmlFor="tripSearch"><Icon name="search" className="icon" /><span className="visually-hidden">Keresés</span><input id="tripSearch" type="search" placeholder="Keresés úti cél vagy utazásnév alapján" value={search} onChange={(event) => setSearch(event.target.value)} /></label>
        <div className="segmented" role="group" aria-label="Szűrés állapot szerint">
          {(['all', 'upcoming', 'ongoing', 'completed'] as const).map((value) => (
            <button key={value} type="button" className={`segmented__btn${filter === value ? ' is-active' : ''}`} aria-pressed={filter === value} onClick={() => setFilter(value)}>
              {value === 'all' ? 'Összes' : value === 'upcoming' ? 'Közelgő' : value === 'ongoing' ? 'Folyamatban' : 'Befejezett'} <span className="segmented__count">{counts[value]}</span>
            </button>
          ))}
        </div>
        <label className="select-inline" htmlFor="tripSort"><span>Rendezés</span><select id="tripSort" value={sort} onChange={(event) => setSort(event.target.value)}><option value="date-asc">Indulás: legkorábbi elöl</option><option value="date-desc">Indulás: legkésőbbi elöl</option><option value="name">Név szerint (A–Z)</option><option value="budget">Költségkeret szerint</option></select></label>
      </div>

      <p className="result-count" aria-live="polite">{search || filter !== 'all' ? `${filteredTrips.length} találat a(z) ${trips.length} utazás közül` : `${trips.length} utazás`}</p>
      {trips.length === 0 ? (
        <EmptyState art={<Doodle name="suitcase" />} title="Még nincs utazásod"
          text="Hozd létre az elsőt, vagy kérj egy kész útitervet az AI-generátortól."
          actions={<a className="btn btn--primary" href="#/trips/new"><Icon name="plus" className="icon icon--sm" />Új utazás</a>} />
      ) : filteredTrips.length === 0 ? (
        <EmptyState art={<Icon name="search" />} title="Nincs a keresésnek megfelelő utazás"
          text="Próbálj más kifejezést, vagy töröld a szűrőket."
          actions={<button type="button" className="btn btn--ghost" onClick={() => { setSearch(''); setFilter('all'); }}>Szűrők törlése</button>} />
      ) : (
        <div className="trip-grid">
          {filteredTrips.map((trip) => (
            <article
              className="trip-card"
              key={trip.id}
              role="link"
              tabIndex={0}
              onClick={(event) => {
                if ((event.target as HTMLElement).closest('button')) return;
                window.location.hash = `#/trips/${trip.id}/overview`;
              }}
              onKeyDown={(event) => {
                if (event.key === 'Enter' || event.key === ' ') {
                  event.preventDefault();
                  window.location.hash = `#/trips/${trip.id}/overview`;
                }
              }}
            >
              <span className="tape" aria-hidden="true" />
              <div className="media trip-card__media"><img src={destinationImageUrl(tripImage(trip), 800)} alt={`${trip.destinationName} látképe`} /></div>
              <div className="trip-card__badges"><button type="button" className={`icon-btn icon-btn--photo icon-btn--sm trip-card__fav${trip.favorite ? ' is-on' : ''}`} aria-pressed={trip.favorite} aria-label={trip.favorite ? 'Eltávolítás a kedvencek közül' : 'Megjelölés kedvencként'} onClick={() => void toggleFavorite(trip)}><Icon name="star" /></button></div>
              <div className="trip-card__body"><h3 className="trip-card__title"><a href={`#/trips/${trip.id}/overview`}>{trip.name}</a></h3><p className="trip-card__dest"><Icon name="pin" className="icon" />{[trip.destinationName, trip.country].filter(Boolean).join(', ')}</p></div>
              <div className="trip-card__foot"><span className="trip-card__foot-label"><Icon name="calendar" className="icon icon--sm" />{formatRange(trip)}</span><div className="trip-card__actions"><button type="button" className="icon-btn icon-btn--sm has-tip" aria-label={`${trip.name} szerkesztése`} data-tip="Szerkesztés" disabled><Icon name="edit" /></button><button type="button" className="icon-btn icon-btn--sm icon-btn--danger has-tip" aria-label={`${trip.name} törlése`} data-tip="Törlés" onClick={() => void removeTrip(trip)}><Icon name="trash" /></button></div></div>
            </article>
          ))}
        </div>
      )}
    </section>
  );
}
