import { destinationImageUrl } from '../utils/destinationImage.ts';
import { TripShareDialog } from '../shared/TripShareDialog.tsx';
import { EmptyState } from '../components/Panels.tsx';
import { useEffect, useRef, useState, type Dispatch, type SetStateAction } from 'react';
import { ApiError } from '../api/client.ts';
import { deleteTrip, getTripDetail, setTripFavorite, type TripDetail, type Trip } from '../api/trips.ts';
import { Doodle, Icon, type IconName } from '../components/Graphics.tsx';
import { ActivityTimeline, ItineraryTab } from './ItineraryTab.tsx';
import { BudgetSummary } from './BudgetPage.tsx';
import { formatTripMoney } from '../utils/money.ts';
import { LogisticsTab } from './LogisticsTab.tsx';
import { TripDocuments } from '../documents/TripDocuments.tsx';
import { tripDetailTabs } from './tripDetailTabs.ts';
import { TripMapTab } from './TripMapTab.tsx';
import { PackingTab } from './PackingTab.tsx';

export function TripDetailPage({ tripId, requestedTab, homeCity, onTripUpdated, onTripsUpdated }: { tripId: string; requestedTab?: string; homeCity?: string | null; onTripUpdated: (trip: Trip) => void; onTripsUpdated: Dispatch<SetStateAction<Trip[]>> }) {
  const [shareOpen, setShareOpen] = useState(false);
  const [actionsOpen, setActionsOpen] = useState(false);
  const [actionPending, setActionPending] = useState(false);
  const [actionError, setActionError] = useState('');
  const actionsRef = useRef<HTMLDivElement>(null);
  const actionsButton = useRef<HTMLButtonElement>(null);
  const [detail, setDetail] = useState<TripDetail | null>(null);
  const [error, setError] = useState('');
  const [today] = useState(() => new Date());
  const [itineraryDay, setItineraryDay] = useState<number>();
  const [targetActivityId, setTargetActivityId] = useState<string>();

  useEffect(() => {
    let active = true;
    getTripDetail(tripId).then(
      (result) => { if (active) setDetail(result); },
      (cause: unknown) => {
        if (active) setError(cause instanceof ApiError ? cause.message : 'Az utazás adatai nem tölthetők be.');
      },
    );
    return () => { active = false; };
  }, [tripId]);

  useEffect(() => {
    if (!actionsOpen) return;
    function closeOnOutsidePress(event: PointerEvent) {
      if (event.target instanceof Node && !actionsRef.current?.contains(event.target)) setActionsOpen(false);
    }
    const close = () => setActionsOpen(false);
    document.addEventListener('pointerdown', closeOnOutsidePress);
    window.addEventListener('hashchange', close);
    return () => {
      document.removeEventListener('pointerdown', closeOnOutsidePress);
      window.removeEventListener('hashchange', close);
    };
  }, [actionsOpen]);

  if (!detail && !error) return <section className="view"><EmptyState status="status" text="Az utazás részleteinek betöltése…" art={<span className="spinner" />} /></section>;
  if (error || !detail) return <section className="view"><EmptyState status="alert" art={<Doodle name="map" />} title="Az utazás nem érhető el" text={error}
    actions={<a className="btn btn--primary" href="#/trips"><Icon name="arrow-left" className="icon icon--sm" />Vissza az utazásokhoz</a>} /></section>;

  const { trip, activities, stays, transports, expenses, packing, participants } = detail;
  async function performAction(action: 'favorite' | 'delete') {
    if (actionPending) return;
    setActionsOpen(false);
    actionsButton.current?.focus();
    if (action === 'delete' && !window.confirm(`Biztosan törlöd ezt az utazást: ${trip.name}?`)) return;
    setActionPending(true);
    setActionError('');
    try {
      if (action === 'delete') {
        await deleteTrip(tripId);
        onTripsUpdated((current) => current.filter((item) => item.id !== tripId));
        if (window.location.hash.split('/')[2] === tripId) window.location.replace('#/trips');
      } else {
        const favorite = !trip.favorite;
        await setTripFavorite(tripId, favorite);
        setDetail((current) => current && { ...current, trip: { ...current.trip, favorite } });
        onTripsUpdated((current) => current.map((item) => item.id === tripId ? { ...item, favorite } : item));
      }
    } catch (cause) {
      setActionError(cause instanceof ApiError ? cause.message : action === 'delete'
        ? 'Az utazást nem sikerült törölni.' : 'A kedvencjelölést nem sikerült menteni.');
    } finally {
      setActionPending(false);
    }
  }
  const formatMoney = (amount: string | number) => formatTripMoney(amount, trip.currency);
  const shortDate = new Intl.DateTimeFormat('hu-HU', { month: 'short', day: 'numeric' });
  const fullDate = new Intl.DateTimeFormat('hu-HU', { year: 'numeric', month: 'long', day: 'numeric' });
  const dateRange = fullDate.formatRange(new Date(`${trip.startDate}T00:00:00`), new Date(`${trip.endDate}T00:00:00`));
  const setDetailTab = (nextTab: string) => window.location.assign(`#/trips/${tripId}/${nextTab}`);
  const visibleTabs = tripDetailTabs.filter((item) => item.id !== 'documents' || trip.role === 'owner');
  const tab = visibleTabs.some((item) => item.id === requestedTab) ? requestedTab : 'overview';
  const image = destinationImageUrl(trip.imageRef, 1800);
  const tripTypeLabels: Record<string, string> = {
    city: 'Városlátogatás', culture: 'Kulturális körút', beach: 'Tengerparti pihenés',
    nature: 'Természet és túrázás', food: 'Gasztronómiai utazás', romantic: 'Romantikus kiruccanás',
    family: 'Családi nyaralás', business: 'Üzleti út',
  };
  const journeys = transports.filter((item) => item.scope === 'journey');
  const stay = stays[0];
  const start = new Date(`${trip.startDate}T00:00:00`);
  const elapsedDays = (Date.UTC(today.getFullYear(), today.getMonth(), today.getDate()) -
    Date.UTC(start.getFullYear(), start.getMonth(), start.getDate())) / 86400000;
  const overviewDay = trip.status === 'ongoing' ? Math.min(trip.dayCount, Math.max(1, elapsedDays + 1)) : 1;
  const overviewDate = new Date(start.getFullYear(), start.getMonth(), start.getDate() + overviewDay - 1);
  const overviewActivities = activities.filter((activity) => activity.dayNumber === overviewDay);
  const spent = Number(trip.totalSpent);
  const budget = Number(trip.budget);
  const remaining = budget - spent;
  const budgetPercent = budget > 0 ? Math.round(spent / budget * 100) : spent > 0 ? 100 : 0;
  const transportIcons: Partial<Record<string, IconName>> = { train: 'train', bus: 'bus', car: 'car', ferry: 'ship', local: 'bus' };
  const transportDate = new Intl.DateTimeFormat('hu-HU', { month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' });
  const infoRows: { icon: IconName; title: string; text: string; alert?: boolean }[] = [
    {
      icon: 'bed',
      title: stay?.name ?? 'Szállás: még nincs megadva',
      text: stay
        ? [`${shortDate.format(new Date(`${stay.checkIn}T00:00:00`))} → ${shortDate.format(new Date(`${stay.checkOut}T00:00:00`))}`, stay.bookingRef].filter(Boolean).join(' · ')
        : 'Add hozzá a foglalás adatait.',
    },
  ];
  const firstJourney = journeys[0];
  const lastJourney = journeys.length > 1 ? journeys.at(-1) : undefined;
  for (const [label, journey] of [['Odaút', firstJourney], ['Hazaút', lastJourney]] as const) {
    if (journey) infoRows.push({
      icon: transportIcons[journey.transportType] ?? 'plane',
      title: `${label}: ${journey.fromPlace} → ${journey.toPlace}`,
      text: [transportDate.format(new Date(journey.departAt)), journey.bookingRef].filter(Boolean).join(' · '),
    });
    else if (label === 'Odaút') infoRows.push({
      icon: 'plane', title: 'Odajutás: még nincs megadva', text: 'Repülő, vonat vagy autó adatai.',
    });
  }
  infoRows.push({
    icon: trip.notes ? 'alert' : 'note',
    title: 'Fontos megjegyzések',
    text: trip.notes?.split('\n').filter(Boolean).slice(0, 2).join(' · ') || 'Nincs megjegyzés.',
    alert: Boolean(trip.notes),
  });

  return (
    <section className="view" data-view="trip-detail">
      {shareOpen && trip.role === 'owner' && <TripShareDialog tripId={tripId} title={trip.name} onClose={() => setShareOpen(false)} />}
      {tab !== 'map' && <div className="trip-hero">
        {image ? <div className="media"><img src={image} alt="" /></div>
          : <div className="media media--fallback" data-label={trip.destinationName} />}
        <span className="postmark postmark--light trip-hero__postmark" aria-hidden="true">
          <span className="postmark__ring">
            <span className="postmark__top">{trip.destinationName.slice(0, 16)}</span>
            <strong className="postmark__main">{trip.startDate.slice(0, 4)}</strong>
            <span className="postmark__bottom">{trip.dayCount} nap</span>
          </span>
        </span>
        <div className="trip-hero__content">
          <div className="trip-hero__top">
            <a className="trip-hero__back" href="#/trips"><Icon name="arrow-left" className="icon icon--sm" />Utazásaim</a>
            <div className="trip-hero__actions">{(trip.role === 'owner' || trip.role === 'editor') && <a className="btn btn--light btn--sm" href={`#/trips/${tripId}/edit`}><Icon name="edit" className="icon icon--sm" />Szerkesztés</a>}
              {trip.role === 'owner' && <button type="button" className="icon-btn icon-btn--photo" aria-label="Megosztás" onClick={() => setShareOpen(true)}><Icon name="share" /></button>}
              <div className="menu-wrap" ref={actionsRef}
                onBlur={(event) => {
                  if (event.relatedTarget && !event.currentTarget.contains(event.relatedTarget)) setActionsOpen(false);
                }}
                onKeyDown={(event) => {
                  if (event.key !== 'Escape' || !actionsOpen) return;
                  event.stopPropagation();
                  setActionsOpen(false);
                  actionsButton.current?.focus();
                }}>
                <button type="button" className="icon-btn icon-btn--photo" ref={actionsButton} aria-label="További műveletek"
                  aria-expanded={actionsOpen} aria-controls={actionsOpen ? 'trip-actions' : undefined}
                  aria-disabled={actionPending} onClick={() => { if (!actionPending) setActionsOpen((open) => !open); }}>
                  <Icon name="more" />
                </button>
                {actionsOpen && <div className="dropdown" id="trip-actions">
                  <button type="button" className="dropdown__item" onClick={() => void performAction('favorite')}>
                    <Icon name="star" />{trip.favorite ? 'Eltávolítás a kedvencekből' : 'Hozzáadás a kedvencekhez'}
                  </button>
                  {trip.role === 'owner' && <button type="button" className="dropdown__item dropdown__item--danger" onClick={() => void performAction('delete')}>
                    <Icon name="trash" />Utazás törlése
                  </button>}
                </div>}
              </div>
            </div>
          </div>
          <div className="trip-hero__bottom">
            <div>
              <span className={`status status--${trip.status} status--on-photo`}>{trip.status === 'ongoing' ? 'Folyamatban' : trip.status === 'completed' ? 'Befejezett' : 'Közelgő'}</span>
              <h1 className="trip-hero__title" style={{ marginTop: 10 }}>{trip.name}</h1>
              <p className="trip-hero__dest"><Icon name="pin" className="icon" />{[trip.destinationName, trip.country].filter(Boolean).join(', ')}</p>
              <div className="trip-hero__facts">
                <span className="chip chip--photo"><Icon name="calendar" className="icon" />{dateRange}</span>
                <span className="chip chip--photo"><Icon name="clock" className="icon" />{trip.dayCount} nap</span>
                <span className="chip chip--photo"><Icon name="users" className="icon" />{trip.travelers} fő</span>
                {trip.source === 'ai' && <span className="chip chip--photo"><Icon name="sparkle" />AI-val tervezve</span>}
              </div>
            </div>
            <div className="trip-hero__budget"><div className="trip-hero__budget-label">Költségkeret</div><div className="trip-hero__budget-value">{formatMoney(trip.budget)}</div><div className="feature-trip__days-label">{formatMoney(trip.totalSpent)} rögzítve</div></div>
          </div>
        </div>
      </div>}

      {actionError && <p className="form-alert" role="alert">{actionError}</p>}
      <div className="tabs-wrap">
        <div className="tabs" role="tablist" aria-label="Az utazás részei">
          {visibleTabs.map((item) => <button key={item.id} type="button" role="tab" aria-selected={tab === item.id}
            className={`tab${tab === item.id ? ' is-active' : ''}`}
            title={item.short ? item.label : undefined} aria-label={item.short ? item.label : undefined}
            onClick={(event) => {
              setDetailTab(item.id);
              // Keskeny képernyőn a kiválasztott fül kerüljön a látható sáv közepére.
              const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
              event.currentTarget.scrollIntoView({ inline: 'center', block: 'nearest', behavior: reduce ? 'auto' : 'smooth' });
            }}><Icon name={item.icon} />{item.short ?? item.label}</button>)}
        </div>
      </div>

      <div className="td-panel" role="tabpanel" aria-label={visibleTabs.find((item) => item.id === tab)?.label}>
        {tab === 'overview' && (
          <div className="two-col">
            <div className="stack">
              <section className="card">
                <h2 className="section-title">Az utazásról</h2>
                <p style={{ marginTop: 10 }} className={`description${trip.description ? '' : ' is-empty'}`}>{trip.description || 'Még nincs leírás. A Szerkesztés gombbal hozzáadhatsz egy rövid megjegyzést.'}</p>
                <dl className="facts">
                  <div><dt><Icon name="calendar" />Időpont</dt><dd>{dateRange}</dd></div>
                  <div><dt><Icon name="clock" />Időtartam</dt><dd>{trip.dayCount} nap, {trip.dayCount - 1} éj</dd></div>
                  <div><dt><Icon name="users" />Utazók</dt><dd>{trip.travelers} fő</dd></div>
                  <div><dt><Icon name="compass" />Típus</dt><dd>{tripTypeLabels[trip.tripType] ?? trip.tripType}</dd></div>
                  <div><dt><Icon name="wallet" />Keret</dt><dd>{formatMoney(trip.budget)}</dd></div>
                  <div><dt><Icon name="sparkle" />Forrás</dt><dd>{trip.source === 'ai' ? 'AI-útitervgenerátor' : 'Saját tervezés'}</dd></div>
                </dl>
              </section>
              <section className="panel">
                <header className="panel__head">
                  <h2 className="panel__title">{trip.status === 'ongoing' ? 'Mai programok' : 'Az első nap programjai'}</h2>
                  <a className="link-arrow" href={`#/trips/${tripId}/itinerary`}>Teljes útiterv<Icon name="arrow-right" className="icon icon--sm" /></a>
                </header>
                <p className="next-day">{overviewDay}. nap · {shortDate.format(overviewDate)}{detail.dayTitles[overviewDay] ? ` · ${detail.dayTitles[overviewDay]}` : ''}</p>
                <div style={{ marginTop: 14 }}><ActivityTimeline day={overviewDay} activities={overviewActivities} formatMoney={formatMoney} /></div>
              </section>
            </div>
            <div className="stack">
              <section className="card">
                <h2 className="section-title">Fontos információk</h2>
                <ul className="info-list" style={{ marginTop: 8 }}>
                  {infoRows.map((row) => <li className={`info-item${row.alert ? ' info-item--alert' : ''}`} key={row.icon === 'note' || row.alert ? 'notes' : row.title}>
                    <span className="info-item__icon"><Icon name={row.icon} /></span>
                    <div><p className="info-item__title">{row.title}</p><p className="info-item__sub">{row.text}</p></div>
                    <a className="link-arrow" href={`#/trips/${tripId}/logistics`}>Részletek</a>
                  </li>)}
                </ul>
              </section>
              <section className="panel">
                <header className="panel__head"><h2 className="panel__title">Költségek</h2><a className="link-arrow" href={`#/trips/${tripId}/budget`}>Kiadások<Icon name="arrow-right" className="icon icon--sm" /></a></header>
                <div className="budget-row__head"><span className="budget-row__nums"><strong>{formatMoney(spent)}</strong> / {formatMoney(budget)}</span></div>
                <div className={`bar bar--lg${remaining < 0 ? ' bar--over' : budgetPercent >= 85 ? ' bar--warn' : ''}`} role="meter" aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.min(budgetPercent, 100)} aria-label={`A keret ${budgetPercent}%-a elköltve`}><span className="bar__fill" style={{ width: `${Math.min(budgetPercent, 100)}%` }} /></div>
                <div className="budget-row__foot"><span>{expenses.length} rögzített tétel</span>{remaining < 0
                  ? <span className="is-over"><Icon name="alert" className="icon icon--sm" />Túllépés: {formatMoney(-remaining)}</span>
                  : <span>Fennmaradó: {formatMoney(remaining)}</span>}</div>
              </section>
              <section className="panel">
                <header className="panel__head"><h2 className="panel__title">Útitársak</h2></header>
                <div className="people">
                  <div className="people__stack">{participants.slice().sort((a, b) => Number(b.role === 'owner') - Number(a.role === 'owner')).slice(0, 5).map((person, index) => (
                    <span className={`avatar avatar--sm${index ? ' avatar--alt' : ''}`} title={person.displayName} key={person.id}>{person.displayName.trim().split(/\s+/).slice(0, 2).map((part) => part[0]).join('').toUpperCase()}</span>
                  ))}</div>
                  <span className="field-help">{participants.length > 1 ? `${participants.length} útitárs` : 'Csak te látod ezt az utazást'}</span>
                </div>
                {trip.role === 'owner' && <button type="button" className="btn btn--ghost btn--sm" style={{ marginTop: 14 }} onClick={() => setShareOpen(true)}><Icon name="share" className="icon icon--sm" />Megosztás</button>}
              </section>
            </div>
          </div>
        )}

        {tab === 'itinerary' && <ItineraryTab
          detail={detail}
          todayDay={trip.status === 'ongoing' ? overviewDay : undefined}
          selectedDay={itineraryDay ?? overviewDay}
          setSelectedDay={(day) => { setTargetActivityId(undefined); setItineraryDay(day); }}
          targetActivityId={targetActivityId}
          formatMoney={formatMoney}
          onDetailUpdated={setDetail}
        />}

        {tab === 'logistics' && <LogisticsTab detail={detail} homeCity={homeCity} formatMoney={formatMoney} onDetailUpdated={setDetail} />}

        {tab === 'documents' && <TripDocuments key={trip.id} detail={detail} />}

        {tab === 'budget' && <BudgetSummary detail={detail} onDetailUpdated={(updated) => { setDetail(updated); onTripUpdated(updated.trip); }} />}

        {tab === 'map' && <TripMapTab detail={detail} todayDay={trip.status === 'ongoing' ? overviewDay : undefined}
          onOpenItinerary={(day, activityId) => { setItineraryDay(day); setTargetActivityId(activityId); }} />}

        {tab === 'packing' && <PackingTab trip={trip} packing={packing}
          onPackingUpdated={(items) => setDetail((current) => current && { ...current, packing: items })} />}
      </div>
    </section>
  );
}
