import { compareRecommendedDestinations, dailyCostHuf, formatHuf, seasonMonths } from '../utils/destinationInsights.ts';
import { destinationImageUrl } from '../utils/destinationImage.ts';
import { useMemo, useState } from 'react';
import { type User } from '../api/auth.ts';
import { setDestinationFavorite, type Destination } from '../api/destinations.ts';
import { type Trip } from '../api/trips.ts';
import { Icon, Doodle, InkStamp, type IconName } from '../components/Graphics.tsx';
import { EmptyPanel, EmptyState, InspoCard } from '../components/Panels.tsx';
import { Toast, ToastRegion } from '../components/Toast.tsx';

export type DashboardData = {
  user: User | null;
  trips: Trip[];
  destinations: Destination[];
  loading: boolean;
  error: string | null;
};

export function Dashboard({ data, firstName, onDestinationFavoriteUpdated }: { data: DashboardData; firstName: string; onDestinationFavoriteUpdated: (slug: string, favorite: boolean) => void }) {
  const [packingNotice, setPackingNotice] = useState(0);
  const [currentTime] = useState(() => Date.now());
  const today = useMemo(() => new Date(currentTime), [currentTime]);
  const { trips } = data;
  const currentMonth = today.getMonth();
  const recommendedDestinations = data.destinations.map((destination) => ({
    destination,
    inSeasonNow: seasonMonths(destination.bestSeason)?.has(currentMonth) ?? false,
  })).sort(compareRecommendedDestinations).slice(0, 4);
  const activeTrips = trips.filter((trip) => trip.status !== 'completed');
  const featuredTrip = trips.find((trip) => trip.status === 'ongoing') ?? trips.find((trip) => trip.status === 'upcoming');
  const upcomingTrips = trips.filter((trip) => trip.status !== 'completed').slice(0, 4);
  const completedTrips = trips.filter((trip) => trip.status === 'completed').slice(0, 2);
  const totalBudget = activeTrips.reduce((sum, trip) => sum + Number(trip.budgetHuf), 0);
  const totalSpent = trips.reduce((sum, trip) => sum + Number(trip.totalSpentHuf), 0);
  const currency = data.user?.defaultCurrency ?? 'HUF';
  const formatMoney = (value: number, code = currency) => new Intl.NumberFormat('hu-HU', { style: 'currency', currency: code, maximumFractionDigits: 0 }).format(value);
  const formatDate = (date: string) => new Intl.DateTimeFormat('hu-HU', { year: 'numeric', month: 'long', day: 'numeric' }).format(new Date(`${date}T00:00:00`));
  const formatRange = (trip: Trip) => `${formatDate(trip.startDate)}–${new Intl.DateTimeFormat('hu-HU', { month: 'long', day: 'numeric' }).format(new Date(`${trip.endDate}T00:00:00`))}`;
  const tripCountdown = (trip: Trip) => trip.status === 'ongoing' ? 'Most zajlik' : `${Math.max(0, Math.ceil((new Date(`${trip.startDate}T00:00:00`).getTime() - currentTime) / 86400000))} nap múlva`;

  const toggleFavorite = async (destination: Destination) => {
    await setDestinationFavorite(destination.slug, !destination.isFavorite);
    onDestinationFavoriteUpdated(destination.slug, !destination.isFavorite);
  };

  if (data.loading) {
    return <section className="view"><EmptyState status="status" text="Az áttekintés betöltése…" art={<span className="spinner" />} /></section>;
  }
  if (data.error) {
    return <section className="view"><EmptyState status="alert" art={<Icon name="user" />} title="Az áttekintés nem érhető el" text={data.error} /></section>;
  }

  return (
    <section className="view" data-view="dashboard">
      <div className="dash-hero">
        <div className="dash-hero__text">
          <div className="dash-hero__doodles" aria-hidden="true">
            <Doodle name="route" className="doodle dash-hero__route" />
            <Doodle name="plane" className="doodle dash-hero__plane" />
            <Doodle name="sun" className="doodle dash-hero__sun" />
            <Doodle name="cloud" className="doodle dash-hero__cloud" />
          </div>
          <p className="eyebrow">{new Intl.DateTimeFormat('hu-HU', { dateStyle: 'full' }).format(today)}</p>
          <h1 className="display">Szép napot, <span className="hl">{firstName}!</span></h1>
          <p className="lead">{featuredTrip ? `Jó utat! „${featuredTrip.name}” ${featuredTrip.status === 'ongoing' ? 'éppen folyamatban van.' : 'lesz a következő utazásod.'}` : 'Még nincs elmentett utazásod. Tervezd meg az első közös kalandot!'}</p>
          <div className="button-row"><a className="btn btn--primary" href="#/trips"><Icon name="plus" className="icon icon--sm" />Új utazás</a><a className="btn btn--ai" href="#/generate"><Icon name="sparkle" className="icon" />Útiterv generálása AI-val</a></div>
        </div>
        {featuredTrip ? <a className="feature-trip" href="#/trips" aria-label={`${featuredTrip.name} megnyitása`}>
          <span className="feature-trip__paper" aria-hidden="true" />
          <div className="feature-trip__photo">
            <div className="media"><img src={destinationImageUrl(featuredTrip.imageRef, 1400) ?? 'https://images.unsplash.com/photo-1519677100203-a0e668c92439?auto=format&fit=crop&w=1400&q=85'} alt={`${featuredTrip.destinationName} látképe`} /></div>
            <div className="feature-trip__content">
              <div className="feature-trip__top"><span className="feature-trip__label">{featuredTrip.status === 'ongoing' ? 'Most zajlik!' : 'Következő utazás'}</span><span className="status status--ongoing status--on-photo">{featuredTrip.status === 'ongoing' ? 'Folyamatban' : 'Közelgő'}</span></div>
              <div className="feature-trip__bottom"><div><h2 className="feature-trip__title">{featuredTrip.name}</h2><p className="feature-trip__meta"><span><Icon name="pin" className="icon icon--sm" />{featuredTrip.destinationName}</span><span><Icon name="calendar" className="icon icon--sm" />{formatRange(featuredTrip)}</span><span><Icon name="users" className="icon icon--sm" />{featuredTrip.travelers} fő</span></p></div><div className="feature-trip__progress"><span className="chip chip--photo"><Icon name="wallet" className="icon" />{formatMoney(Number(featuredTrip.totalSpent), featuredTrip.currency)} rögzítve</span></div></div>
            </div>
          </div>
          <InkStamp top={featuredTrip.destinationName} main={featuredTrip.startDate.slice(0, 4)} bottom="Itinera" className="feature-trip__postmark" seed={featuredTrip.id} />
        </a> : <EmptyState compact art={<Doodle name="suitcase" />} title="Még nincs utazásod"
          text="Az első utazásod adatai itt fognak megjelenni."
          actions={<a className="btn btn--primary" href="#/trips/new"><Icon name="plus" className="icon icon--sm" />Új utazás</a>} />}
      </div>
      <div className="stat-row">
        <Stat icon="suitcase" label="Utazások" value={String(trips.length)} small="db" sub={`${activeTrips.length} aktív · ${trips.filter((trip) => trip.status === 'completed').length} befejezett`} />
        <Stat icon="clock" label="Következő utazásig" value={featuredTrip ? tripCountdown(featuredTrip) : '–'} sub={featuredTrip ? featuredTrip.destinationName : 'Még nincs következő utazás'} />
        <Stat icon="wallet" label="Tervezett teljes költség" value={formatMoney(totalBudget, 'HUF')} sub={`${activeTrips.length} aktív utazás kerete, HUF-ra váltva`} />
        <Stat icon="chart" label="Eddig rögzített kiadás" value={formatMoney(totalSpent, 'HUF')} sub={totalBudget > 0 ? `a tervezett keret ${Math.round((totalSpent / totalBudget) * 100)}%-a` : 'Még nincs rögzített kiadás'} />
      </div>
      <div className="dash-grid">
        <section className="panel dash-grid__upcoming"><header className="panel__head"><h2 className="panel__title">Közelgő utazások</h2><a href="#/trips" className="link-arrow">Összes utazás <Icon name="arrow-right" className="icon icon--sm" /></a></header><div className="upcoming-list">{upcomingTrips.length ? upcomingTrips.map((trip) => <TripRow key={trip.id} trip={trip} date={formatRange(trip)} countdown={tripCountdown(trip)} />) : <EmptyPanel text="Nincs közelgő utazásod." />}</div></section>
        <section className="panel dash-grid__budget"><header className="panel__head"><h2 className="panel__title">Költségvetés röviden</h2><a href="#/budget" className="link-arrow">Részletek <Icon name="arrow-right" className="icon icon--sm" /></a></header><BudgetRows trips={activeTrips} formatMoney={formatMoney} /></section>
        <section className="panel dash-grid__recent"><header className="panel__head"><h2 className="panel__title">Legutóbbi utazások</h2></header><ul className="recent-list">{completedTrips.length ? completedTrips.map((trip) => <TripRow key={trip.id} trip={trip} date={formatRange(trip)} countdown={formatDate(trip.endDate)} />) : <EmptyPanel text="Még nincs befejezett utazásod." />}</ul></section>
        <section className="panel dash-grid__quick">
          <header className="panel__head"><h2 className="panel__title">Gyors elérés</h2></header>
          <div className="quick-grid">
            <a href="#/trips" className="quick-link"><Icon name="suitcase" /><span>Utazásaim</span></a>
            <a href="#/budget" className="quick-link"><Icon name="wallet" /><span>Kiadások és keretek</span></a>
            <a href="#/map" className="quick-link"><Icon name="map" /><span>Térképnézet</span></a>
            {featuredTrip
              ? <a href={`#/trips/${featuredTrip.id}/packing`} className="quick-link"><Icon name="checklist" /><span>Csomaglista</span></a>
              : <button type="button" className="quick-link" onClick={() => setPackingNotice((current) => current + 1)}><Icon name="checklist" /><span>Csomaglista</span></button>}
            <a href="#/destinations" className="quick-link"><Icon name="pin" /><span>Úticélok</span></a>
            <a href="#/profile" className="quick-link"><Icon name="sliders" /><span>Beállítások</span></a>
          </div>
        </section>
      </div>
      {packingNotice > 0 && <ToastRegion><Toast key={packingNotice}
        notice={{ type: 'info', message: 'Nincs közelgő utazás, amihez csomagolni kellene.' }} /></ToastRegion>}
      <section className="dash-inspiration" aria-labelledby="dash-inspo-title">
        <header className="section-head">
          <div><h2 className="section-title" id="dash-inspo-title">Inspiráció a következő utadhoz</h2><p className="section-sub">Böngéssz az ajánlott úti célok között, és mentsd el, ami megtetszik.</p></div>
          <p className="hand-note section-head__note" aria-hidden="true">ötletek a következő utadhoz <Doodle name="arrow" className="doodle doodle--arrow" /></p>
          <a href="#/destinations" className="link-arrow">Úticélok felfedezése <Icon name="arrow-right" className="icon icon--sm" /></a>
        </header>
        <div className="inspo-grid">
          {recommendedDestinations.map(({ destination }) => {
            const cost = dailyCostHuf(destination);
            return (
              <InspoCard
                key={destination.slug}
                slug={destination.slug}
                name={destination.name}
                country={destination.country}
                season={destination.bestSeason ?? 'Egész évben'}
                tagline={destination.tagline ?? ''}
                price={cost !== null ? `~${formatHuf(cost)} Ft/fő/nap` : 'Költség hamarosan'}
                image={destination.imageRef} imageAlt={destination.imageAlt}
                favorite={destination.isFavorite}
                onFavorite={() => void toggleFavorite(destination)}
              />
            );
          })}
        </div>
      </section>
    </section>
  );
}

function Stat({ icon, label, value, small, sub }: { icon: IconName; label: string; value: string; small?: string; sub: string }) {
  const doodle = icon === 'suitcase' ? 'suitcase' : icon === 'clock' ? 'plane' : icon === 'wallet' ? 'coins' : 'ticket';
  return (
    <div className="stat">
      <Doodle name={doodle as 'suitcase' | 'plane' | 'coins' | 'ticket'} className="doodle stat__doodle" />
      <span className="stat__label"><Icon name={icon} />{label}</span>
      <span className="stat__value">{value}{small && <small>{small}</small>}</span>
      <span className="stat__sub">{sub}</span>
    </div>
  );
}

function TripRow({ trip, date, countdown }: { trip: Trip; date: string; countdown: string }) {
  const fallbackImage = trip.destinationName === 'Prága'
    ? 'https://images.unsplash.com/photo-1519677100203-a0e668c92439?auto=format&fit=crop&w=200&q=80'
    : trip.destinationName === 'Róma'
      ? 'https://images.unsplash.com/photo-1552832230-c0197dd311b5?auto=format&fit=crop&w=200&q=80'
      : trip.destinationName === 'Párizs'
        ? 'https://images.unsplash.com/photo-1502602898657-3e91760cbb34?auto=format&fit=crop&w=200&q=80'
        : trip.destinationName === 'Barcelona'
          ? 'https://images.unsplash.com/photo-1583422409516-2895a77efded?auto=format&fit=crop&w=200&q=80'
          : trip.destinationName === 'Amalfi-part'
            ? 'https://images.unsplash.com/photo-1612698093158-e07ac200d44e?auto=format&fit=crop&w=200&q=80'
            : 'https://images.unsplash.com/photo-1506905925346-21bda4d32df4?auto=format&fit=crop&w=200&q=80';
  const image = destinationImageUrl(trip.imageRef, 200) ?? fallbackImage;

  return (
    <article
      className="trip-row"
      role="link"
      tabIndex={0}
      onClick={() => window.location.hash = `#/trips/${trip.id}/overview`}
      onKeyDown={(event) => {
        if (event.key === 'Enter' || event.key === ' ') {
          event.preventDefault();
          window.location.hash = `#/trips/${trip.id}/overview`;
        }
      }}
    >
      <span className="trip-row__thumb media" style={{ backgroundImage: `url("${image}")`, backgroundSize: 'cover', backgroundPosition: 'center' }} />
      <span className="trip-row__text">
        <a className="trip-row__title" href={`#/trips/${trip.id}/overview`}>{trip.name}</a>
          <span className="trip-row__meta"><span><Icon name="pin" className="icon" />{trip.destinationName}</span><span><Icon name="calendar" className="icon" />{date}</span></span>
      </span>
      <span className="trip-row__aside"><span className={`countdown-pill${trip.status === 'ongoing' ? ' countdown-pill--now' : ''}`}>{countdown}</span></span>
    </article>
  );
}

function BudgetRows({ trips, formatMoney }: { trips: Trip[]; formatMoney: (value: number, currency?: string) => string }) {
  if (!trips.length) return <EmptyPanel text="Még nincs költségvetéssel rendelkező aktív utazásod." />;
  const rows = trips.slice(0, 4).map((trip) => {
    const budget = Number(trip.budget);
    const spent = Number(trip.totalSpent);
    const pct = budget > 0 ? Math.min(100, Math.round((spent / budget) * 100)) : 0;
    return { id: trip.id, title: trip.name, spent: formatMoney(spent, trip.currency), budget: formatMoney(budget, trip.currency), pct, remaining: `Még ${formatMoney(Math.max(0, budget - spent), trip.currency)}`, warning: pct >= 80 };
  });
  return (
    <div className="budget-rows">
      {rows.map((row) => (
        <div className="budget-row" key={row.id}>
          <div className="budget-row__head"><a className="budget-row__name" href={`#/budget/${row.id}`}>{row.title}</a><span className="budget-row__nums"><strong>{row.spent}</strong> / {row.budget}</span></div>
          <div className={`bar${row.warning ? ' bar--warn' : ''}`}><span className="bar__fill" style={{ width: `${row.pct}%` }} /></div>
          <div className="budget-row__foot"><span>{row.pct}% elköltve</span>{row.warning ? <span className="is-warn">{row.remaining}</span> : <span>{row.remaining}</span>}</div>
        </div>
      ))}
      <div className="budget-total"><span>Összesen még elkölthető (HUF)</span><strong>{formatMoney(trips.reduce((sum, trip) => sum + Math.max(0, Number(trip.budgetHuf) - Number(trip.totalSpentHuf)), 0), 'HUF')}</strong></div>
    </div>
  );
}
