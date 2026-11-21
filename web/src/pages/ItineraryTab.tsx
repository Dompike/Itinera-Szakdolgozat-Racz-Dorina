import { EmptyState } from '../components/Panels.tsx';
import { useEffect, useRef, useState } from 'react';
import { ApiError } from '../api/client.ts';
import { getTripDetail, saveActivity, deleteActivity, reorderActivities, type ActivityInput, type TripDetail, type TripDetailActivity } from '../api/trips.ts';
import { Icon } from '../components/Graphics.tsx';
import { activityCategories, activityMinutes, activityTime } from '../utils/activities.ts';

function activityDuration(minutes: number) {
  const hours = Math.floor(minutes / 60);
  const remainder = minutes % 60;
  return hours ? `${hours} óra${remainder ? ` ${remainder} perc` : ''}` : `${remainder} perc`;
}

type ActivityMoney = (amount: string | number) => string;
type TimelineActions = {
  pending: boolean;
  add: () => void;
  edit: (activity: TripDetailActivity) => void;
  remove: (activity: TripDetailActivity) => void;
  move: (from: number, to: number) => void;
};

export function ActivityTimeline({ day, activities, formatMoney, actions, targetActivityId, compact }: {
  day: number;
  activities: TripDetailActivity[];
  formatMoney: ActivityMoney;
  actions?: TimelineActions;
  targetActivityId?: string;
  compact?: boolean;
}) {
  const [drag, setDrag] = useState<{ from: number; over: number } | null>(null);

  const target = useRef<HTMLLIElement>(null);
  useEffect(() => {
    const item = target.current;
    if (!item) return;
    item.focus({ preventScroll: true });
    item.scrollIntoView({ block: 'center', behavior: 'instant' });
  }, [targetActivityId, day]);

  if (!activities.length) return <EmptyState compact heading="h3" art={<Icon name="calendar" />} title="Erre a napra még nincs program"
    text={actions ? 'Adj hozzá egy látnivalót, éttermet vagy egy kis pihenőt.' : undefined}
    actions={actions && <button className="btn btn--primary btn--sm" type="button" onClick={actions.add} disabled={actions.pending}>
      <Icon name="plus" className="icon icon--sm" />Program hozzáadása
    </button>} />;

  return <ol className={compact ? 'timeline timeline--compact' : 'timeline'} aria-label={`${day}. nap programjai`}>
    {activities.map((activity, index) => {
      const category = activityCategories[activity.category] ?? activityCategories.sight;
      const targeted = activity.id === targetActivityId;
      return <li ref={targeted ? target : undefined} tabIndex={targeted ? -1 : undefined}
        className={`tl-item${targeted ? ' is-targeted' : ''}${drag?.from === index ? ' is-dragging' : drag?.over === index ? (drag.from < index ? ' drop-after' : ' drop-before') : ''}`} key={activity.id}
        draggable={Boolean(actions && !actions.pending)}
        onDragStart={actions && ((event) => {
          event.dataTransfer.setData('text/plain', activity.id);
          event.dataTransfer.effectAllowed = 'move';
          setDrag({ from: index, over: index });
        })}
        onDragOver={actions && ((event) => {
          if (!drag) return;
          event.preventDefault();
          event.dataTransfer.dropEffect = 'move';
          if (drag.over !== index) setDrag({ ...drag, over: index });
        })}
        onDragEnd={actions && (() => setDrag(null))}
        onDrop={actions && ((event) => {
          event.preventDefault();
          if (drag && activities[drag.from]?.id === event.dataTransfer.getData('text/plain')) actions.move(drag.from, index);
          setDrag(null);
        })}>
        <div className="tl-item__time">
          <span className="tl-item__start">{activity.startTime.slice(0, 5)}</span>
          <span className="tl-item__end">– {activityTime(activityMinutes(activity.startTime) + activity.durationMin)}</span>
        </div>
        <div className="tl-item__rail"><span className={`tl-dot tl-dot--${activity.category}`} title={category.label}><Icon name={category.icon} /></span></div>
        <div className="tl-card">
          <div className="tl-card__head">
            <p className="tl-card__title">{activity.title}</p>
            {actions && <div className="tl-card__actions">
              <span className="icon-btn icon-btn--sm tl-card__grip" aria-hidden="true" title="Húzd az áthelyezéshez"><Icon name="grip" /></span>
              <button className="icon-btn icon-btn--sm" type="button" disabled={actions.pending || index === 0} aria-label={`${activity.title} feljebb mozgatása`} onClick={() => actions.move(index, index - 1)}><Icon name="chevron-up" /></button>
              <button className="icon-btn icon-btn--sm" type="button" disabled={actions.pending || index === activities.length - 1} aria-label={`${activity.title} lejjebb mozgatása`} onClick={() => actions.move(index, index + 1)}><Icon name="chevron-down" /></button>
              <button className="icon-btn icon-btn--sm" type="button" disabled={actions.pending} aria-label={`${activity.title} szerkesztése`} onClick={() => actions.edit(activity)}><Icon name="edit" /></button>
              <button className="icon-btn icon-btn--sm icon-btn--danger" type="button" disabled={actions.pending} aria-label={`${activity.title} törlése`} onClick={() => actions.remove(activity)}><Icon name="trash" /></button>
            </div>}
          </div>
          <div className="tl-card__meta">
            <span><Icon name="pin" />{activity.location}</span>
            <span><Icon name="clock" />{activityDuration(activity.durationMin)}</span>
            {Number(activity.cost) > 0 && <span><Icon name="wallet" />{formatMoney(activity.cost)}</span>}
            <span className="chip cat-chip"><Icon name={category.icon} />{category.label}</span>
          </div>
          {activity.note && <p className="note-alert tl-card__note"><Icon name="alert" />{activity.note}</p>}
        </div>
      </li>;
    })}
  </ol>;
}

export type ActivityDialogState =
  | { kind: 'form'; day: number; activity?: TripDetailActivity }
  | { kind: 'delete'; activity: TripDetailActivity };

export function ItineraryTab({ detail, todayDay, selectedDay, setSelectedDay, formatMoney, onDetailUpdated, targetActivityId }: {
  detail: TripDetail;
  todayDay?: number;
  selectedDay: number;
  targetActivityId?: string;
  setSelectedDay: (day: number) => void;
  formatMoney: ActivityMoney;
  onDetailUpdated: (detail: TripDetail) => void;
}) {
  const { trip, activities, dayTitles } = detail;
  const [dialog, setDialog] = useState<ActivityDialogState | null>(null);
  const [pending, setPending] = useState(false);
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');
  const [dialogError, setDialogError] = useState('');
  const canEdit = trip.role === 'owner' || trip.role === 'editor';
  const start = new Date(`${trip.startDate}T00:00:00`);
  const days = Array.from({ length: trip.dayCount }, (_, index) => index + 1);
  const dateForDay = (day: number) => new Date(start.getFullYear(), start.getMonth(), start.getDate() + day - 1);
  const shortDate = new Intl.DateTimeFormat('hu-HU', { month: 'short', day: 'numeric' });
  const weekday = new Intl.DateTimeFormat('hu-HU', { weekday: 'long' });
  const fullDate = new Intl.DateTimeFormat('hu-HU', { year: 'numeric', month: 'long', day: 'numeric', weekday: 'long' });
  const activitiesByDay = new Map<number, TripDetailActivity[]>();
  for (const activity of activities) {
    const items = activitiesByDay.get(activity.dayNumber);
    if (items) items.push(activity);
    else activitiesByDay.set(activity.dayNumber, [activity]);
  }

  async function mutate(action: () => Promise<void>, success: string, targetDay?: number) {
    setPending(true);
    setMessage('');
    setError('');
    setDialogError('');
    try {
      await action();
      setDialog(null);
      if (targetDay && selectedDay !== 0) setSelectedDay(targetDay);
      try {
        onDetailUpdated(await getTripDetail(trip.id));
        setMessage(success);
      } catch {
        setError('A módosítás mentve, de a lista nem tölthető be. Frissítsd az oldalt.');
      }
    } catch (cause) {
      const text = cause instanceof ApiError ? cause.message : 'A művelet nem sikerült.';
      if (dialog) setDialogError(text);
      else setError(text);
      if (cause instanceof ApiError && cause.status === 409) {
        try { onDetailUpdated(await getTripDetail(trip.id)); }
        catch { setError('A lista időközben megváltozott. Frissítsd az oldalt.'); }
      }
    } finally {
      setPending(false);
    }
  }

  function openDialog(value: ActivityDialogState) {
    setDialogError('');
    setDialog(value);
  }

  return <div className="stack">
    <div className="day-bar" role="group" aria-label="Napok">
      {days.map((day) => {
        const date = dateForDay(day);
        return <button type="button" key={day} aria-pressed={selectedDay === day}
          className={`day-pill${selectedDay === day ? ' is-active' : ''}${todayDay === day ? ' is-today' : ''}`}
          onClick={() => setSelectedDay(day)}>
          <span className="day-pill__label">{day}. nap{todayDay === day ? ' · ma' : ''}</span>
          <span className="day-pill__date">{shortDate.format(date)}</span>
          <span className="day-pill__count">{weekday.format(date)} · {activitiesByDay.get(day)?.length ?? 0} program</span>
        </button>;
      })}
      <button type="button" aria-pressed={selectedDay === 0} className={`day-pill${selectedDay === 0 ? ' is-active' : ''}`} onClick={() => setSelectedDay(0)}>
        <span className="day-pill__label">Mind</span><span className="day-pill__date">Összes nap</span><span className="day-pill__count">{activities.length} program</span>
      </button>
    </div>
    {error && <p className="form-alert" role="alert">{error}</p>}
    {message && <p className="form-note" role="status"><Icon name="check" />{message}</p>}
    <section className="card">
      {(selectedDay === 0 ? days : [selectedDay]).map((day) => {
        const items = activitiesByDay.get(day) ?? [];
        const duration = items.reduce((total, item) => total + item.durationMin, 0);
        const cost = items.reduce((total, item) => total + Number(item.cost), 0);
        const add = () => openDialog({ kind: 'form', day });
        return <section className="day-section" key={day}>
          <div className="day-head">
            <div>
              <h2 className="day-head__title">{day}. nap{dayTitles[day] && <span> · {dayTitles[day]}</span>}</h2>
              <p className="day-head__date">{fullDate.format(dateForDay(day))}</p>
              <div className="day-head__stats">
                <span className="chip"><Icon name="calendar" />{items.length} program</span>
                <span className="chip"><Icon name="clock" />{activityDuration(duration)}</span>
                {cost > 0 && <span className="chip"><Icon name="wallet" />{formatMoney(cost)}</span>}
              </div>
            </div>
            {canEdit && <button className="btn btn--primary btn--sm" type="button" disabled={pending} onClick={add}><Icon name="plus" className="icon icon--sm" />Program hozzáadása</button>}
          </div>
          <ActivityTimeline day={day} targetActivityId={targetActivityId} activities={items} formatMoney={formatMoney} actions={canEdit ? {
            pending, add,
            edit: (activity) => openDialog({ kind: 'form', day, activity }),
            remove: (activity) => openDialog({ kind: 'delete', activity }),
            move: (from, to) => {
              if (from === to || pending) return;
              const ids = items.map(({ id }) => id);
              const [moved] = ids.splice(from, 1);
              ids.splice(to, 0, moved);
              void mutate(() => reorderActivities(trip.id, day, ids), 'A programok sorrendje módosult.');
            },
          } : undefined} />
        </section>;
      })}
    </section>
    {canEdit && <p className="form-note"><Icon name="info" className="icon icon--sm" />A programok sorrendjét a nyilakkal vagy húzással módosíthatod. Az időpontok követik az új sorrendet.</p>}
    {dialog && <ActivityDialog state={dialog} days={days} dayLabel={(day) => `${day}. nap · ${shortDate.format(dateForDay(day))}`}
      defaultTime={dialog.kind === 'form' ? nextActivityTime(activitiesByDay.get(dialog.day)?.at(-1)) : '09:00'}
      currency={trip.currency} pending={pending} error={dialogError} onClose={() => setDialog(null)}
      onSave={(input, id) => mutate(() => saveActivity(trip.id, id, input), id ? 'A program módosult.' : 'A program hozzáadva.', input.dayNumber)}
      onDelete={(id) => mutate(() => deleteActivity(trip.id, id), 'A program törölve.')}
    />}
  </div>;
}

export function nextActivityTime(last?: TripDetailActivity) {
  if (!last) return '09:00';
  const next = Math.ceil((activityMinutes(last.startTime) + last.durationMin + 15) / 15) * 15;
  return activityTime(Math.min(22 * 60, next));
}

export function ActivityDialog({ state, days, dayLabel, defaultTime, currency, pending, error, onClose, onSave, onDelete }: {
  state: ActivityDialogState;
  days: number[];
  dayLabel: (day: number) => string;
  defaultTime: string;
  currency: string;
  pending: boolean;
  error: string;
  onClose: () => void;
  onSave: (input: ActivityInput, id?: string) => void;
  onDelete: (id: string) => void;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  const activity = state.activity;
  const durations = Array.from(new Set([30, 45, 60, 90, 120, 150, 180, 240, 300, 480, activity?.durationMin ?? 90])).sort((a, b) => a - b);

  useEffect(() => {
    const element = ref.current;
    element?.showModal();
    return () => element?.close();
  }, []);

  const deleting = state.kind === 'delete';
  function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (pending) return;
    if (state.kind === 'delete') {
      onDelete(state.activity.id);
      return;
    }
    const form = new FormData(event.currentTarget);
    const text = (name: string) => String(form.get(name) ?? '').trim();
    onSave({
      title: text('title'), location: text('location'), dayNumber: Number(text('day')),
      startTime: text('time'), durationMin: Number(text('duration')), category: text('category'),
      cost: Number(text('cost')), note: text('note') || null,
    }, activity?.id);
  }

  return <dialog ref={ref} className={`modal${deleting ? ' modal--sm' : ''}`} aria-labelledby="activity-dialog-title"
    onCancel={(event) => { event.preventDefault(); if (!pending) onClose(); }}>
    <form className="modal__inner" onSubmit={submit}>
      <header className="modal__head">
        <h2 className="modal__title" id="activity-dialog-title">{deleting ? 'Biztosan törlöd?' : activity ? 'Program szerkesztése' : 'Új program'}</h2>
        <button className="icon-btn" type="button" aria-label="Bezárás" disabled={pending} onClick={onClose}><Icon name="x" /></button>
      </header>
      <div className="modal__body">
        {error && <p className="form-alert" role="alert">{error}</p>}
        {state.kind === 'delete' ? <p className="confirm__message">Törlöd ezt a programot? {state.activity.title}</p> : <div className="form-grid">
          <div className="field field--full"><label htmlFor="af-title">Program neve <span className="req" aria-hidden="true">*</span></label><input autoFocus id="af-title" type="text" name="title" required maxLength={100} defaultValue={activity?.title} placeholder="pl. Colosseum és Forum Romanum" /></div>
          <div className="field field--full"><label htmlFor="af-location">Helyszín <span className="req" aria-hidden="true">*</span></label><input id="af-location" type="text" name="location" required maxLength={150} defaultValue={activity?.location} placeholder="pl. Colosseum, Piazza del Colosseo" aria-describedby="af-location-help" /><p id="af-location-help" className="field-help">Adj meg helynevet, pontos címet vagy koordinátát (pl. 41.89021, 12.49223). Több helyszínt pontosvesszővel választhatsz el.</p></div>
          <div className="field"><label htmlFor="af-day">Utazási nap</label><select id="af-day" name="day" defaultValue={state.day}>{days.map((day) => <option key={day} value={day}>{dayLabel(day)}</option>)}</select></div>
          <div className="field"><label htmlFor="af-time">Kezdési idő <span className="req" aria-hidden="true">*</span></label><input id="af-time" name="time" type="time" required defaultValue={activity?.startTime.slice(0, 5) ?? defaultTime} /></div>
          <div className="field"><label htmlFor="af-duration">Becsült időtartam</label><select id="af-duration" name="duration" defaultValue={activity?.durationMin ?? 90}>{durations.map((duration) => <option value={duration} key={duration}>{activityDuration(duration)}</option>)}</select></div>
          <div className="field"><label htmlFor="af-category">Kategória</label><select id="af-category" name="category" defaultValue={activity?.category ?? 'sight'}>{Object.entries(activityCategories).map(([key, category]) => <option value={key} key={key}>{category.label}</option>)}</select></div>
          <div className="field"><label htmlFor="af-cost">Költség (összesen) <span className="label-suffix">{currency}</span></label><input id="af-cost" name="cost" type="number" min="0" max="9999999999.99" step="0.01" inputMode="decimal" defaultValue={Number(activity?.cost) || ''} placeholder="0" /></div>
          <div className="field field--full"><label htmlFor="af-note">Megjegyzés</label><textarea id="af-note" name="note" rows={2} maxLength={240} defaultValue={activity?.note ?? ''} placeholder="Foglalás, nyitvatartás, tipp…" /></div>
        </div>}
      </div>
      <footer className="modal__foot">
        <button type="button" className="btn btn--ghost" disabled={pending} onClick={onClose}>Mégse</button>
        <button type="submit" className={`btn ${deleting ? 'btn--danger' : 'btn--primary'}`} disabled={pending}>{pending ? 'Mentés…' : deleting ? 'Törlés' : 'Program mentése'}</button>
      </footer>
    </form>
  </dialog>;
}
