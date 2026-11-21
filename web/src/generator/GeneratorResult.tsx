import { Doodle, Icon, type IconName } from '../components/Graphics.tsx';
import { formatTripMoney } from '../utils/money.ts';
import { ActivityTimeline } from '../pages/ItineraryTab.tsx';
import type { TripDetailActivity } from '../api/trips.ts';
import { addDays, INTERESTS, interestChipClass, PACES, parseDate, toISODate, TRAVEL_STYLES } from './formData.js';
import type { Plan } from './plan.ts';

const STEPS = ['Az igények értelmezése', 'Látnivalók és éttermek válogatása', 'A napi ritmus összeállítása', 'Költségek becslése'];
export const LOADING_STEPS = STEPS.length;

export function EmptyGeneratorResult() {
  return <div className="gen-empty">
    <div className="gen-empty__art" aria-hidden="true">
      <Doodle name="map" className="doodle gen-empty__map" />
      <Doodle name="plane" className="doodle gen-empty__plane" />
      <Doodle name="balloon" className="doodle gen-empty__balloon" />
      <Doodle name="star" className="doodle gen-empty__star" />
    </div>
    <h2 className="gen-empty__title">Itt jelenik meg az útiterv</h2>
    <p className="gen-empty__text">A példaszöveg már ki van töltve: egy kattintás a „Útiterv generálása” gombra, és megnézheted, mit javasol az Itinera.</p>
    <ol className="gen-steps">
      <li><span><strong>Írd le az utazást</strong>Saját szavaiddal vagy a mezők kitöltésével.</span></li>
      <li><span><strong>Generálj</strong>Napi bontású terv készül, becsült költségekkel.</span></li>
      <li><span><strong>Szerkeszd és mentsd</strong>Minden program módosítható, mentés után saját utazásként kezelheted.</span></li>
    </ol>
  </div>;
}

export function GeneratorLoading({ step, stepMs, reducedMotion }: { step: number; stepMs: number; reducedMotion: boolean }) {
  const route = 'M10 100 C 90 20, 170 120, 250 60 S 390 10, 470 40';
  return <div className="gen-loading" role="status">
    <svg className="gen-loading__flight" viewBox="0 0 480 120" aria-hidden="true">
      <path className="gen-loading__path" d={route} />
      <circle className="gen-loading__dot" cx="10" cy="100" r="5" />
      <use href="#d-pin" x="456" y="6" width="28" height="38" className="doodle" />
      <g className="doodle" key={step} transform={reducedMotion ? 'translate(10 100)' : undefined}>
        <use href="#d-plane" x="-22" y="-22" width="44" height="44" />
        {!reducedMotion && <animateMotion dur={`${stepMs}ms`} fill="freeze" calcMode="linear" keyPoints={`${step / LOADING_STEPS};${(step + 1) / LOADING_STEPS}`} keyTimes="0;1" rotate="auto" path={route} />}
      </g>
    </svg>
    <div><p className="gen-loading__title">Készül az útiterv…</p><p className="gen-loading__sub">egy pillanat, és mutatjuk a terveket!</p></div>
    <ol className="load-steps">{STEPS.map((label, index) => <li key={label} className={`load-step${index < step ? ' is-done' : index === step ? ' is-active' : ''}`}>
      <span className="load-step__icon">{index < step ? <Icon name="check" /> : <span className={index === step ? 'spinner' : 'load-step__dot'} />}</span>{label}
    </li>)}</ol>
    <div className="load-skeleton" aria-hidden="true"><div className="skeleton" /><div className="skeleton" /><div className="skeleton" /></div>
  </div>;
}

const fullDate = new Intl.DateTimeFormat('hu-HU', { year: 'numeric', month: 'long', day: 'numeric' });
const monthDay = new Intl.DateTimeFormat('hu-HU', { month: 'long', day: 'numeric' });
const weekday = new Intl.DateTimeFormat('hu-HU', { weekday: 'long' });

function formatDateRange(start: Date, end: Date) {
  if (start.getFullYear() !== end.getFullYear()) return `${fullDate.format(start)} – ${fullDate.format(end)}`;
  if (start.getMonth() !== end.getMonth()) return `${fullDate.format(start)} – ${monthDay.format(end)}`;
  if (start.getDate() === end.getDate()) return fullDate.format(start);
  return `${fullDate.format(start).slice(0, -1)}–${end.getDate()}.`;
}

export function GeneratorResult({ plan, days, saving, error, onName, onSave, onRegenerate, onDiscard, onAdd, onEdit, onRemove, onMove }: {
  plan: Plan;
  days: number[];
  saving: boolean;
  error: string;
  onName: (name: string) => void;
  onSave: () => void;
  onRegenerate: () => void;
  onDiscard: () => void;
  onAdd: (day: number) => void;
  onEdit: (activity: TripDetailActivity) => void;
  onRemove: (activity: TripDetailActivity) => void;
  onMove: (day: number, from: number, to: number) => void;
}) {
  const { trip, input, estimate } = plan;
  const style = TRAVEL_STYLES[input.style];
  const money = (amount: number | string) => formatTripMoney(amount, trip.currency);
  const budget = input.budget;
  const hasBudget = budget !== null;
  const withinBudget = hasBudget && estimate.total <= budget;
  const percent = budget && budget > 0 ? Math.round(estimate.total / budget * 100) : estimate.total > 0 ? 101 : 0;
  const dailyPlans = days.map((day) => ({
    day, date: addDays(parseDate(trip.startDate), day - 1), title: trip.dayTitles[day],
    activities: trip.activities.filter((activity) => activity.dayNumber === day),
  }));
  const structured = {
    name: trip.name, destination: trip.destination, country: trip.country,
    startDate: trip.startDate, endDate: trip.endDate, travelers: trip.travelers, summary: plan.summary,
    style: input.style, pace: input.pace, interests: input.interests, currency: trip.currency, budget,
    days: dailyPlans.map(({ day, date, title, activities }) => ({
      day, date: toISODate(date), title,
      activities: activities.map(({ startTime, title, location, category, durationMin, cost, note }) => ({
        time: startTime, title, location, category, durationMinutes: durationMin, estimatedCost: Number(cost), note,
      })),
    })),
    estimatedBudget: { ...Object.fromEntries(estimate.rows.map(({ key, amount }) => [key, amount])), total: estimate.total },
  };

  return <div className="gen-plan">
    <header className="gen-plan__head">
      <span className="postmark postmark--sm gen-plan__postmark" aria-hidden="true"><span className="postmark__ring">
        <span className="postmark__top">AI-terv</span><strong className="postmark__main">{days.length} nap</strong><span className="postmark__bottom">{trip.destination.slice(0, 14)}</span>
      </span></span>
      <div className="button-row button-row--tight"><span className="eyebrow eyebrow--ai"><Icon name="sparkle" className="icon icon--sm" />Javasolt útiterv</span><span className="chip chip--ai">AI-válasz</span></div>
      <h2 className="gen-plan__title">{trip.destination}, {days.length} nap</h2>
      <p className="gen-plan__summary">{plan.summary}</p>
      <div className="gen-plan__chips">
        <span className="chip"><Icon name="calendar" />{formatDateRange(new Date(`${trip.startDate}T12:00:00`), new Date(`${trip.endDate}T12:00:00`))}</span>
        <span className="chip"><Icon name="users" />{trip.travelers} fő</span>
        <span className="chip"><Icon name={style.icon as IconName} />{style.label}</span>
        <span className="chip"><Icon name="clock" />{PACES[input.pace].label}</span>
        {input.interests.map((key: string) => <span key={key} className={interestChipClass(key)}>{INTERESTS[key as keyof typeof INTERESTS]}</span>)}
      </div>
      <div className="field gen-plan__name"><label htmlFor="gen-trip-name">Mentés ezen a néven</label><input id="gen-trip-name" maxLength={70} value={trip.name} onChange={(event) => onName(event.currentTarget.value)} disabled={saving} /></div>
      <div className="gen-plan__actions">
        <button type="button" className="btn btn--primary" disabled={saving} onClick={onSave}><Icon name="check" className="icon icon--sm" />{saving ? 'Mentés…' : 'Mentés utazásként'}</button>
        <button type="button" className="btn btn--ghost" disabled={saving} onClick={onRegenerate}><Icon name="refresh" className="icon icon--sm" />Újragenerálás</button>
        <button type="button" className="btn btn--ghost" disabled={saving} onClick={onDiscard}>Elvetés</button>
      </div>
      {error && <p className="form-alert" role="alert">{error}</p>}
    </header>
    <section className="gen-plan__section gen-plan__section--notice">
      <div className="prompt-samples gen-plan__notice"><div className="prompt-samples__head">
        <p className="prompt-samples__title"><Icon name="info" className="icon icon--sm" />AI által készített javaslat</p>
        <p className="field-help">A tervet az AI a leírásod és a megadott adatok alapján állította össze. Indulás előtt ellenőrizd a helyszíneket, a nyitvatartást és az árakat.</p>
      </div></div>
    </section>
    <section className="gen-plan__section">
      <h3 className="section-title gen-plan__cost-title">Becsült költségek</h3>
      <div className="estimate">
        <ul className="estimate__rows">
          {estimate.rows.map(({ key, icon, label, amount }) => <li className="estimate__row" key={key}><span><Icon name={icon as IconName} />{label}</span><span>{money(amount)}</span></li>)}
          <li className="estimate__row estimate__total"><span>Összesen</span><span>{money(estimate.total)}</span></li>
        </ul>
        <div className="estimate__compare">
          <p className="estimate__compare-label">{hasBudget ? `Megadott keret: ${money(budget)}` : 'Keret'}</p>
          {hasBudget && <div className={`bar${percent > 100 ? ' bar--over' : percent >= 85 ? ' bar--warn' : ''}`} role="meter" aria-label="A költségkeret felhasználása" aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.min(percent, 100)}><span className="bar__fill" style={{ width: `${Math.min(percent, 100)}%` }} /></div>}
          {hasBudget ? <p className={`estimate__compare-value ${withinBudget ? 'is-ok' : 'is-over'}`}>
            <Icon name={withinBudget ? 'check' : 'alert'} className="icon icon--sm" />
            {withinBudget ? `Belefér a keretbe, ${money(budget - estimate.total)} tartalékkal.` : `${money(estimate.total - budget)} összeggel meghaladja a keretet.`}
          </p> : <p className="estimate__compare-value">Nem adtál meg keretet; mentéskor a becslés lesz a tervezett keret.</p>}
          <p className="field-help">Tájékoztató becslés átlagárakkal; a valós árak eltérhetnek.</p>
        </div>
      </div>
    </section>
    <section className="gen-plan__section">
      <h3 className="section-title gen-plan__days-title">Napi bontás</h3>
      <p className="field-help gen-plan__days-help">Mentés előtt bármelyik programot szerkesztheted, törölheted vagy átrendezheted.</p>
      {dailyPlans.map(({ day, date, title, activities }) => <div className="gen-day" key={day}>
        <div className="gen-day__head">
          <h4 className="gen-day__title">{day}. nap · {title}<small>{monthDay.format(date)}, {weekday.format(date)}</small></h4>
          <button type="button" className="btn btn--ghost btn--sm" onClick={() => onAdd(day)} disabled={saving}><Icon name="plus" className="icon icon--sm" />Program</button>
        </div>
        <ActivityTimeline day={day} activities={activities} formatMoney={money} compact actions={{
          pending: saving, add: () => onAdd(day), edit: onEdit, remove: onRemove, move: (from, to) => onMove(day, from, to),
        }} />
      </div>)}
    </section>
    <section className="gen-plan__section">
      <details className="json-details">
        <summary><Icon name="chevron-down" className="icon icon--sm" />Strukturált válasz (JSON)</summary>
        <p>A feldolgozott útiterv JSON-formátumban, a programokon végzett módosításokkal együtt.</p>
        <pre>{JSON.stringify(structured, null, 2)}</pre>
      </details>
    </section>
  </div>;
}
