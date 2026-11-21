import { useEffect, useState, type ReactNode } from 'react';
import { getTripDetail, type Trip, type TripDetail } from '../api/trips.ts';
import { Doodle, Icon, type IconName } from '../components/Graphics.tsx';
import { FirstRunOverview } from './FirstRunOverview.tsx';

const steps: { id: 'trip' | 'logistics' | 'budget'; icon: IconName; action: string }[] = [
  { id: 'trip', icon: 'suitcase', action: 'Új utazás' },
  { id: 'logistics', icon: 'bed', action: 'Szállás hozzáadása' },
  { id: 'budget', icon: 'wallet', action: 'Kiadás rögzítése' },
];

function Checklist({ trip, dismiss }: { trip?: Trip; dismiss: () => void }) {
  const [detail, setDetail] = useState<TripDetail | null>(null);
  const tripId = trip?.id;

  useEffect(() => {
    if (!tripId) return;
    let active = true;
    getTripDetail(tripId).then((result) => {
      if (active) setDetail(result);
    }).catch(() => {});
    return () => { active = false; };
  }, [tripId]);

  if (tripId && detail?.trip.id !== tripId) return null;

  const progress = {
    trip: Boolean(tripId),
    logistics: Boolean(detail?.stays.length),
    budget: Boolean(detail?.expenses.length),
  };
  const next = steps.find((step) => !progress[step.id]);
  if (!next) return null;
  const completed = steps.filter((step) => progress[step.id]).length;

  return (
    <section className="card ob-check" aria-labelledby="ob-check-title">
      <header className="ob-check__head">
        <span className="ob-check__stamp" aria-hidden="true"><Icon name="compass" /></span>
        <div className="ob-check__heading">
          <h2 className="ob-check__title" id="ob-check-title">Első lépések</h2>
          {trip && <p>{trip.name}</p>}
        </div>
        <button className="icon-btn" type="button" aria-label="Első lépések elrejtése" onClick={dismiss}><Icon name="x" /></button>
      </header>
      <div className="ob-check__progress" role="progressbar" aria-label="Elvégzett lépések" aria-valuemin={0} aria-valuemax={steps.length} aria-valuenow={completed}>
        <div className="ob-check__segments" aria-hidden="true">
          {steps.map((step) => <span key={step.id} className={progress[step.id] ? 'is-done' : undefined} />)}
        </div>
        <span aria-hidden="true">{completed}/{steps.length} kész</span>
      </div>
      <a className="ob-check__action" href={trip ? `#/trips/${trip.id}/${next.id}` : '#/trips/new'}>
        <Icon name={next.icon} />
        <span>{next.action}</span>
        <Icon name="arrow-right" className="icon icon--sm" />
      </a>
    </section>
  );
}

export function OverviewOnboarding({ trips, userId, firstName, onGenerate, children }: {
  trips: Trip[];
  userId: string;
  firstName: string;
  onGenerate: (prompt: string) => void;
  children: ReactNode;
}) {
  const dismissKey = `itinera:onboarding:checklist:${userId}`;
  const [dismissed, setDismissed] = useState(() => localStorage.getItem(dismissKey) === '1');
  const [skipped, setSkipped] = useState(false);
  const trip = trips.find(({ status }) => status === 'ongoing') ?? trips.find(({ status }) => status === 'upcoming') ?? trips[0];

  if (!trip && !skipped) {
    return <FirstRunOverview userName={firstName} prefill={sessionStorage.getItem('itinera:prefill') ?? ''} onGenerate={onGenerate} onSkip={() => setSkipped(true)} />;
  }

  return (
    <>
      {trip && children}
      {!trip && <section className="ob-empty">
        <Doodle name="suitcase" className="doodle ob-empty__doodle" />
        <h1 className="ob-empty__title">Még nincs utazásod</h1>
        <p className="ob-empty__text">Az áttekintésen az első mentett utazásod után jelennek meg a terveid és a költségeid.</p>
        <div className="button-row ob-empty__actions">
          <button className="btn btn--ai" type="button" onClick={() => setSkipped(false)}>Vissza a bevezetőhöz</button>
          <a className="btn btn--primary" href="#/trips/new">Új utazás</a>
        </div>
      </section>}
      {!dismissed && <Checklist key={trip?.id} trip={trip} dismiss={() => {
        localStorage.setItem(dismissKey, '1');
        setDismissed(true);
      }} />}
    </>
  );
}
