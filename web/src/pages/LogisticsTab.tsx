import { FilePicker } from '../components/FilePicker.tsx';
import { EmptyState } from '../components/Panels.tsx';
import { useEffect, useRef, useState, type FormEvent, type ReactNode } from 'react';
import { documentAccept, encodeDocumentFile } from '../api/documents.ts';
import { ApiError } from '../api/client.ts';
import { deleteBooking, saveBooking, saveTravelNotes, type BookingType } from '../api/logistics.ts';
import { getTripDetail, type TripDetail, type TripDetailStay, type TripDetailTransport } from '../api/trips.ts';
import { Icon, type IconName } from '../components/Graphics.tsx';

const transportTypes: Record<string, { icon: IconName; label: string }> = {
  flight: { icon: 'plane', label: 'Repülő' },
  train: { icon: 'train', label: 'Vonat' },
  bus: { icon: 'bus', label: 'Busz' },
  car: { icon: 'car', label: 'Autó' },
  ferry: { icon: 'ship', label: 'Komp, hajó' },
  local: { icon: 'bus', label: 'Tömegközlekedés' },
};

const stayPhotos = ['1631049307264-da0ec9d70304', '1590490360182-c33d57733427', '1582719478250-c89cae4dc85b', '1611892440504-42a792e24d32', '1618773928121-c32242e63f39'];
const monthDay = new Intl.DateTimeFormat('hu-HU', { month: 'short', day: 'numeric', timeZone: 'UTC' });
const shortDate = (value: string) => monthDay.format(new Date(value.slice(0, 10) + 'T00:00:00Z'));
const ticketTime = (value: string) => `${shortDate(value)} ${value.slice(11, 16)}`;
type MoneyFormatter = (amount: string | number) => string;
type BookingDialog =
  | { kind: 'stays'; stay?: TripDetailStay }
  | { kind: 'transports'; scope: TripDetailTransport['scope']; transport?: TripDetailTransport }
  | { kind: 'delete'; type: BookingType; id: string; label: string };

function BookingPanel({ title, addLabel, onAdd, emptyIcon, emptyTitle, emptyText, children }: {
  title: string; addLabel: string; onAdd?: () => void; emptyIcon: IconName;
  emptyTitle: string; emptyText: string; children?: ReactNode;
}) {
  return <section className="panel">
    <header className="panel__head">
      <h2 className="panel__title">{title}</h2>
      {onAdd && <button className="btn btn--secondary btn--sm" type="button" onClick={onAdd}><Icon name="plus" className="icon icon--sm" />{addLabel}</button>}
    </header>
    {children ? <div className="item-list">{children}</div> : <EmptyState compact heading="h3" art={<Icon name={emptyIcon} />} title={emptyTitle} text={emptyText} />}
  </section>;
}

function BookingActions({ label, onEdit, onDelete }: { label: string; onEdit: () => void; onDelete: () => void }) {
  return <>
    <button type="button" className="icon-btn icon-btn--sm" aria-label={`${label} szerkesztése`} onClick={onEdit}><Icon name="edit" /></button>
    <button type="button" className="icon-btn icon-btn--sm icon-btn--danger" aria-label={`${label} törlése`} onClick={onDelete}><Icon name="trash" /></button>
  </>;
}

function StayCard({ stay, formatMoney, actions }: { stay: TripDetailStay; formatMoney: MoneyFormatter; actions?: ReactNode }) {
  const [imageFailed, setImageFailed] = useState(false);
  const hash = [...stay.id].reduce((sum, char) => sum + char.charCodeAt(0), 0);
  const photo = stayPhotos[hash % stayPhotos.length];
  const nights = (Date.parse(stay.checkOut) - Date.parse(stay.checkIn)) / 86400000;
  return <article className="stay-card">
    {imageFailed ? <div className="media media--fallback stay-card__media" data-label={stay.name} /> :
      <div className="media stay-card__media"><img src={`https://images.unsplash.com/photo-${photo}?auto=format&fit=crop&w=900&q=80`}
        alt={`${stay.name}: illusztrációs szobafotó`} loading="lazy" onError={() => setImageFailed(true)} /></div>}
    <div className="stay-card__body">
      <p className="stay-card__name">{stay.name}</p>
      {stay.address && <p className="stay-card__address"><Icon name="pin" />{stay.address}</p>}
      <p className="stay-card__dates">{shortDate(stay.checkIn)}<Icon name="arrow-right" />{shortDate(stay.checkOut)}<span className="chip">{nights} éj</span></p>
      <div className="stay-card__extra">
        {stay.bookingRef && <span className="chip chip--mono"><Icon name="ticket" />{stay.bookingRef}</span>}
        {Number(stay.price) > 0 && <span className="chip chip--primary"><Icon name="wallet" />{formatMoney(stay.price)}</span>}
      </div>
      {stay.notes && <p className="stay-card__notes">{stay.notes}</p>}
    </div>
    {actions && <div className="item-actions">{actions}</div>}
  </article>;
}

function TicketCard({ item, formatMoney, actions }: { item: TripDetailTransport; formatMoney: MoneyFormatter; actions?: ReactNode }) {
  const type = transportTypes[item.transportType] ?? transportTypes.flight;
  const placeCode = (place: string) => /\(([A-Z]{3})\)/.exec(place)?.[1] ??
    (place.normalize('NFD').replace(/[^a-z]/gi, '').slice(0, 3).toUpperCase() || '—');
  return <article className="ticket">
    <div className="ticket__main">
      <div className="ticket__top">
        <span className="ticket__type"><Icon name={type.icon} />{type.label}</span>
        {item.scope === 'local' && <span className="chip">Helyi</span>}
      </div>
      <div className="ticket__route">
        <div className="ticket__end">
          <div className="ticket__code">{placeCode(item.fromPlace)}</div>
          <div className="ticket__place" title={item.fromPlace}>{item.fromPlace}</div>
          <div className="ticket__time">{ticketTime(item.departAt)}</div>
        </div>
        <div className="ticket__path"><Icon name={type.icon} /></div>
        <div className="ticket__end ticket__end--to">
          <div className="ticket__code">{placeCode(item.toPlace)}</div>
          <div className="ticket__place" title={item.toPlace}>{item.toPlace}</div>
          <div className="ticket__time">{item.arriveAt ? ticketTime(item.arriveAt) : '–'}</div>
        </div>
      </div>
      {item.notes && <p className="ticket__notes">{item.notes}</p>}
    </div>
    <div className="ticket__stub">
      <dl className="ticket__field"><dt>Foglalás</dt><dd>{item.bookingRef || '–'}</dd></dl>
      <dl className="ticket__field"><dt>Költség</dt><dd>{Number(item.cost) > 0 ? formatMoney(item.cost) : '–'}</dd></dl>
      <div className="ticket__barcode" aria-hidden="true" />
      {actions && <div className="ticket__stub-actions">{actions}</div>}
    </div>
  </article>;
}

export function LogisticsTab({ detail, homeCity, formatMoney, onDetailUpdated }: {
  detail: TripDetail; homeCity?: string | null; formatMoney: MoneyFormatter;
  onDetailUpdated: (value: TripDetail) => void;
}) {
  const { trip, stays, transports } = detail;
  const canEdit = trip.role === 'owner' || trip.role === 'editor';
  const [notes, setNotes] = useState(trip.notes ?? '');
  const [dialog, setDialog] = useState<BookingDialog | null>(null);
  const [pending, setPending] = useState(false);
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');
  const [dialogError, setDialogError] = useState('');
  const journeys = transports.filter((item) => item.scope === 'journey');
  const locals = transports.filter((item) => item.scope === 'local');

  function openDialog(value: BookingDialog) {
    if (pending) return;
    setDialogError('');
    setDialog(value);
  }

  async function mutate(action: () => Promise<void>, success: string) {
    if (pending) return;
    setPending(true);
    setMessage('');
    setError('');
    setDialogError('');
    try {
      await action();
      setDialog(null);
      setMessage(success);
      try {
        onDetailUpdated(await getTripDetail(trip.id));
      } catch {
        setError('A módosítás mentve, de az adatok nem tölthetők újra. Frissítsd az oldalt.');
      }
    } catch (cause) {
      const text = cause instanceof ApiError ? cause.message : 'A módosítás nem sikerült.';
      if (dialog) setDialogError(text);
      else setError(text);
    } finally {
      setPending(false);
    }
  }

  function submitDialog(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!dialog) return;
    if (dialog.kind === 'delete') {
      void mutate(() => deleteBooking(trip.id, dialog.type, dialog.id), 'A foglalás törölve.');
      return;
    }
    const form = new FormData(event.currentTarget);
    const text = (key: string) => String(form.get(key) ?? '').trim();
    const shared = { bookingRef: text('bookingRef') || null, notes: text('notes') || null, addExpense: form.has('addExpense') };
    if (dialog.kind === 'stays') {
      void mutate(async () => saveBooking(trip.id, 'stays', dialog.stay?.id, {
        ...shared, name: text('name'), address: text('address') || null, checkIn: text('checkIn'),
        checkOut: text('checkOut'), price: Number(text('price')),
        file: await encodeDocumentFile(form.get('file') as File | null),
      }), 'A szállás mentve.');
    } else {
      void mutate(() => saveBooking(trip.id, 'transports', dialog.transport?.id, {
        ...shared, transportType: text('transportType'), scope: text('scope') === 'local' ? 'local' : 'journey',
        fromPlace: text('fromPlace'), toPlace: text('toPlace'), departAt: text('departAt'),
        arriveAt: text('arriveAt') || null, cost: Number(text('cost')),
      }), 'A közlekedési tétel mentve.');
    }
  }

  const notesPanel = <form className="panel panel--alert notes-area" onSubmit={(event) => {
    event.preventDefault();
    const value = notes.trim();
    void mutate(() => saveTravelNotes(trip.id, value || null), 'A megjegyzések mentve.');
  }}>
    <header className="panel__head"><h2 className="panel__title"><Icon name="alert" />Fontos megjegyzések</h2></header>
    <label className="visually-hidden" htmlFor="trip-notes">Fontos megjegyzések</label>
    <textarea id="trip-notes" rows={5} maxLength={1200} readOnly={!canEdit} value={notes} onChange={(e) => setNotes(e.target.value)}
      placeholder={canEdit ? 'Nyitvatartások, öltözködési szabályok, vészhelyzeti számok…' : 'Nincs megjegyzés.'} />
    {canEdit && <div className="button-row"><button className="btn btn--primary btn--sm" disabled={pending || notes.trim() === (trip.notes ?? '')} type="submit">Megjegyzések mentése</button></div>}
  </form>;

  const notesInColumn = Math.max(journeys.length, locals.length) > 2;
  const shortColumn = journeys.length <= locals.length ? 'journey' : 'local';
  return <div className="logistics-grid" aria-busy={pending}>
    {error && <p className="form-alert" role="alert">{error}</p>}
    {message && <p className="form-note" role="status"><Icon name="check" />{message}</p>}
    {trip.role === 'owner' && <a className="link-arrow" href={`#/trips/${trip.id}/documents`}><Icon name="ticket" />Foglalások és dokumentumok</a>}
    <BookingPanel title="Szállás" addLabel="Szállás" onAdd={canEdit ? () => openDialog({ kind: 'stays' }) : undefined}
      emptyIcon="bed" emptyTitle="Még nincs szállás megadva" emptyText="Rögzítsd a foglalás adatait, hogy minden egy helyen legyen.">
      {stays.length > 0 && stays.map((stay) => <StayCard key={stay.id} stay={stay} formatMoney={formatMoney} actions={canEdit &&
        <BookingActions label={stay.name} onEdit={() => openDialog({ kind: 'stays', stay })}
          onDelete={() => openDialog({ kind: 'delete', type: 'stays', id: stay.id, label: stay.name })} />} />)}
    </BookingPanel>
    <div className="logistics-grid__cols">
      {([
        { scope: 'journey', items: journeys, title: 'Odajutás és hazaút', add: 'Közlekedés', icon: 'plane', empty: 'Még nincs járat vagy vonat', text: 'Add meg, hogyan jutsz el az úti célra és haza.' },
        { scope: 'local', items: locals, title: 'Helyi közlekedés', add: 'Helyi közlekedés', icon: 'bus', empty: 'Nincs helyi közlekedés rögzítve', text: 'Bérletek, transzferek, autóbérlés.' },
      ] as const).map(({ scope, items, title, add, icon, empty, text }) => <div className="stack" key={scope}>
        <BookingPanel title={title} addLabel={add} onAdd={canEdit ? () => openDialog({ kind: 'transports', scope }) : undefined}
          emptyIcon={icon} emptyTitle={empty} emptyText={text}>
          {items.length > 0 && items.map((item) => {
            const label = `${item.fromPlace} → ${item.toPlace}`;
            return <TicketCard key={item.id} item={item} formatMoney={formatMoney} actions={canEdit &&
              <BookingActions label={label} onEdit={() => openDialog({ kind: 'transports', scope, transport: item })}
                onDelete={() => openDialog({ kind: 'delete', type: 'transports', id: item.id, label })} />} />;
          })}
        </BookingPanel>
        {notesInColumn && shortColumn === scope && notesPanel}
      </div>)}
    </div>
    {!notesInColumn && notesPanel}
    {dialog && <LogisticsDialog dialog={dialog} trip={trip} homeCity={homeCity} pending={pending} error={dialogError}
      onClose={() => setDialog(null)} onSubmit={submitDialog} />}
  </div>;
}

function LogisticsDialog({ dialog, trip, homeCity, pending, error, onClose, onSubmit }: {
  dialog: BookingDialog; trip: TripDetail['trip']; homeCity?: string | null; pending: boolean;
  error: string; onClose: () => void; onSubmit: (event: FormEvent<HTMLFormElement>) => void;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const element = ref.current;
    element?.showModal();
    return () => element?.close();
  }, []);
  const deleting = dialog.kind === 'delete';
  const title = deleting ? 'Biztosan törlöd?' : dialog.kind === 'stays'
    ? (dialog.stay ? 'Szállás szerkesztése' : 'Szállás hozzáadása')
    : (dialog.transport ? 'Közlekedés szerkesztése' : 'Közlekedés hozzáadása');

  return <dialog className={`modal${deleting ? ' modal--sm' : ''}`} ref={ref} aria-labelledby="logistics-dialog-title"
    onCancel={(event) => { event.preventDefault(); if (!pending) onClose(); }}>
    <form className="modal__inner" onSubmit={onSubmit}>
      <header className="modal__head">
        <h2 className="modal__title" id="logistics-dialog-title">{title}</h2>
        <button type="button" className="icon-btn" aria-label="Bezárás" disabled={pending} onClick={onClose}><Icon name="x" /></button>
      </header>
      <div className="modal__body">
        {error && <p className="form-alert" role="alert">{error}</p>}
        {deleting ? <p className="confirm__message">Törlöd ezt a foglalást? {dialog.label}</p> : <div className="form-grid">
          {dialog.kind === 'stays' ? <StayFields stay={dialog.stay} trip={trip} /> :
            <TransportFields item={dialog.transport} scope={dialog.scope} trip={trip} homeCity={homeCity} />}
        </div>}
      </div>
      <footer className="modal__foot">
        <button type="button" className="btn btn--ghost" disabled={pending} onClick={onClose}>Mégse</button>
        <button type="submit" className={`btn ${deleting ? 'btn--danger' : 'btn--primary'}`} disabled={pending}>
          {pending ? 'Mentés…' : deleting ? 'Törlés' : dialog.kind === 'stays' ? 'Szállás mentése' : 'Mentés'}
        </button>
      </footer>
    </form>
  </dialog>;
}

function Field({ name, label, full, required, children }: {
  name: string; label: ReactNode; full?: boolean; required?: boolean; children: ReactNode;
}) {
  return <div className={`field${full ? ' field--full' : ''}`}>
    <label htmlFor={`booking-${name}`}>{label}{required && <span className="req" aria-hidden="true"> *</span>}</label>
    {children}
  </div>;
}

function ExpenseCheckbox({ children }: { children: ReactNode }) {
  return <label className="check field--full">
    <input type="checkbox" name="addExpense" defaultChecked />
    <span className="check__box" aria-hidden="true"><Icon name="check" /></span><span>{children}</span>
  </label>;
}

function StayFields({ stay, trip }: { stay?: TripDetailStay; trip: TripDetail['trip'] }) {
  return <>
    <Field name="name" label="Szállás neve" full required>
      <input id="booking-name" name="name" maxLength={100} required defaultValue={stay?.name} placeholder="pl. Hotel Campo de' Fiori" />
    </Field>
    <Field name="address" label="Cím" full>
      <input id="booking-address" name="address" maxLength={200} defaultValue={stay?.address ?? ''} placeholder="Utca, házszám, város" />
    </Field>
    <Field name="checkIn" label="Bejelentkezés" required>
      <input id="booking-checkIn" name="checkIn" type="date" required defaultValue={stay?.checkIn ?? trip.startDate} />
    </Field>
    <Field name="checkOut" label="Kijelentkezés" required>
      <input id="booking-checkOut" name="checkOut" type="date" required defaultValue={stay?.checkOut ?? trip.endDate} />
    </Field>
    <Field name="bookingRef" label="Foglalási azonosító">
      <input id="booking-bookingRef" name="bookingRef" maxLength={60} defaultValue={stay?.bookingRef ?? ''} placeholder="pl. HCF-48213" />
    </Field>
    <Field name="price" label={<>Ár (összesen) <span className="label-suffix">{trip.currency}</span></>}>
      <input id="booking-price" name="price" type="number" min="0" max="9999999999.99" step="0.01" inputMode="decimal" defaultValue={Number(stay?.price) || ''} placeholder="0" />
    </Field>
    <Field name="notes" label="Megjegyzések" full>
      <textarea id="booking-notes" name="notes" rows={2} maxLength={240} defaultValue={stay?.notes ?? ''} placeholder="Reggeli, késői érkezés, parkolás…" />
    </Field>
    {trip.role === 'owner' && <Field name="file" label="Foglalási dokumentum" full>
      <FilePicker id="booking-file" name="file" accept={documentAccept} helpId="booking-file-help" />
      <p id="booking-file-help" className="field-help">{stay ? 'Új fájl választásával lecserélheted a mellékletet. ' : ''}PDF, JPEG, PNG, GIF vagy WebP, legfeljebb 5 MB. A fájlt a Foglalások és dokumentumok fülön találod.</p>
    </Field>}
    {!stay && <ExpenseCheckbox>Az ár rögzítése kiadásként a költségvetésben</ExpenseCheckbox>}
  </>;
}

function TransportFields({ item, scope, trip, homeCity }: {
  item?: TripDetailTransport; scope: TripDetailTransport['scope']; trip: TripDetail['trip']; homeCity?: string | null;
}) {
  return <>
    <Field name="transportType" label="Közlekedés típusa">
      <select id="booking-transportType" name="transportType" defaultValue={item?.transportType ?? (scope === 'local' ? 'local' : 'flight')}>
        {Object.entries(transportTypes).map(([value, { label }]) => <option value={value} key={value}>{label}</option>)}
      </select>
    </Field>
    <Field name="scope" label="Szakasz">
      <select id="booking-scope" name="scope" defaultValue={item?.scope ?? scope}>
        <option value="journey">Odajutás / hazaút</option><option value="local">Helyi közlekedés</option>
      </select>
    </Field>
    <Field name="fromPlace" label="Indulási hely" required>
      <input id="booking-fromPlace" name="fromPlace" required maxLength={120} defaultValue={item?.fromPlace ?? (scope === 'local' ? '' : homeCity || 'Budapest')} placeholder="pl. Budapest (BUD)" />
    </Field>
    <Field name="toPlace" label="Érkezési hely" required>
      <input id="booking-toPlace" name="toPlace" required maxLength={120} defaultValue={item?.toPlace ?? (scope === 'local' ? '' : trip.destinationName)} placeholder="pl. Róma Fiumicino (FCO)" />
    </Field>
    <Field name="departAt" label="Indulás" required>
      <input id="booking-departAt" name="departAt" type="datetime-local" required defaultValue={item?.departAt.slice(0, 16) ?? `${trip.startDate}T09:00`} />
    </Field>
    <Field name="arriveAt" label="Érkezés">
      <input id="booking-arriveAt" name="arriveAt" type="datetime-local" defaultValue={item?.arriveAt?.slice(0, 16) ?? ''} />
    </Field>
    <Field name="bookingRef" label="Foglalási vagy járatazonosító">
      <input id="booking-bookingRef" name="bookingRef" maxLength={60} defaultValue={item?.bookingRef ?? ''} placeholder="pl. W6 2345" />
    </Field>
    <Field name="cost" label={<>Költség <span className="label-suffix">{trip.currency}</span></>}>
      <input id="booking-cost" name="cost" type="number" min="0" max="9999999999.99" step="0.01" inputMode="decimal" defaultValue={Number(item?.cost) || ''} placeholder="0" />
    </Field>
    <Field name="notes" label="Megjegyzések" full>
      <textarea id="booking-notes" name="notes" rows={2} maxLength={240} defaultValue={item?.notes ?? ''} placeholder="Poggyász, beszállókapu, átszállás…" />
    </Field>
    {!item && <ExpenseCheckbox>A költség rögzítése kiadásként a költségvetésben</ExpenseCheckbox>}
  </>;
}
