import { DestinationField, destinationSelectionError, matchDestination } from '../components/DestinationField.tsx';
import { destinationImageUrl } from '../utils/destinationImage.ts';
import { EmptyState } from '../components/Panels.tsx';
import { useEffect, useRef, useState } from 'react';
import { ApiError } from '../api/client.ts';
import { type Destination } from '../api/destinations.ts';
import { createTrip, getTripDetail, updateTrip, type TripDetail } from '../api/trips.ts';
import { getTrips, type Trip } from '../api/trips.ts';
import { Icon, Doodle } from '../components/Graphics.tsx';

function DateField({ id, label, value, onChange, min }: {
  id: string;
  label: React.ReactNode;
  value: string;
  onChange: (value: string) => void;
  min?: string;
}) {
  const [open, setOpen] = useState(false);
  const initial = value ? new Date(`${value}T00:00:00`) : new Date();
  const [month, setMonth] = useState(initial);
  const displayValue = value
    ? new Intl.DateTimeFormat('hu-HU', { year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date(`${value}T00:00:00`))
    : '';
  const monthLabel = new Intl.DateTimeFormat('hu-HU', { month: 'long', year: 'numeric' }).format(month);
  const first = new Date(month.getFullYear(), month.getMonth(), 1);
  const mondayOffset = (first.getDay() + 6) % 7;
  const start = new Date(month.getFullYear(), month.getMonth(), 1 - mondayOffset);
  const days = Array.from({ length: 42 }, (_, index) => {
    const date = new Date(start.getFullYear(), start.getMonth(), start.getDate() + index);
    return date;
  });
  const iso = (date: Date) => `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;
  const isDisabled = (date: Date) => Boolean(min && iso(date) < min);

  useEffect(() => {
    if (value) setMonth(new Date(`${value}T00:00:00`));
  }, [value]);

  return (
    <div className="field date-field">
      <label htmlFor={id}>{label}</label>
      <div className="date-field__control">
        <input id={id} type="text" value={displayValue} placeholder="éééé. hh. nn." readOnly required onClick={() => setOpen((current) => !current)} />
        <button type="button" className="date-field__toggle" aria-label="Naptár megnyitása" aria-expanded={open} onClick={() => setOpen((current) => !current)}><Icon name="calendar" /></button>
      </div>
      {open && (
        <div className="date-popover" role="dialog" aria-label="Dátum kiválasztása">
          <header className="date-popover__head">
            <button type="button" aria-label="Előző hónap" onClick={() => setMonth((current) => new Date(current.getFullYear(), current.getMonth() - 1, 1))}>‹</button>
            <strong>{monthLabel}</strong>
            <button type="button" aria-label="Következő hónap" onClick={() => setMonth((current) => new Date(current.getFullYear(), current.getMonth() + 1, 1))}>›</button>
          </header>
          <div className="date-popover__weekdays">{['H', 'K', 'Sze', 'Cs', 'P', 'Szo', 'V'].map((day) => <span key={day}>{day}</span>)}</div>
          <div className="date-popover__days">
            {days.map((date) => {
              const dateIso = iso(date);
              const outside = date.getMonth() !== month.getMonth();
              const selected = dateIso === value;
              return (
                <button
                  type="button"
                  key={dateIso}
                  className={`${outside ? 'is-outside' : ''}${selected ? ' is-selected' : ''}`}
                  disabled={isDisabled(date)}
                  onClick={() => {
                    onChange(dateIso);
                    setOpen(false);
                  }}
                >{date.getDate()}</button>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}

type TripFormProps = {
  destinations: Destination[];
  onTripsUpdated: (trips: Trip[]) => void;
};

export function EditTripPage({ tripId, ...formProps }: TripFormProps & { tripId: string }) {
  const [trip, setTrip] = useState<TripDetail['trip'] | null>(null);
  const [error, setError] = useState('');

  useEffect(() => {
    let active = true;
    getTripDetail(tripId).then(
      ({ trip }) => {
        if (!active) return;
        if (trip.role === 'owner' || trip.role === 'editor') setTrip(trip);
        else setError('Ehhez az utazáshoz megtekintői jogosultságod van.');
      },
      (cause: unknown) => {
        if (active) setError(cause instanceof ApiError ? cause.message : 'Az utazás adatai nem tölthetők be.');
      },
    );
    return () => { active = false; };
  }, [tripId]);

  if (trip) return <TripFormPage {...formProps} trip={trip} />;
  return <section className="view">{error ? <EmptyState status="alert" art={<Doodle name="ticket" />} title="A szerkesztés nem érhető el" text={error}
    actions={<a className="btn btn--primary" href={`#/trips/${tripId}`}>Vissza az utazáshoz</a>} />
    : <EmptyState status="status" text="Az utazás adatainak betöltése…" art={<span className="spinner" />} />}</section>;
}

export function TripFormPage({ destinations, onTripsUpdated, trip, initialDestination }: TripFormProps & { trip?: TripDetail['trip']; initialDestination?: Destination }) {
  const returnPath = trip ? `#/trips/${trip.id}` : '#/trips';
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const layoutRef = useRef<HTMLDivElement>(null);
  const currencyRef = useRef<HTMLSelectElement>(null);
  const tipRef = useRef<HTMLDivElement>(null);
  const [name, setName] = useState(trip?.name ?? '');
  const [destinationName, setDestinationName] = useState(trip?.destinationName ?? initialDestination?.name ?? '');
  const [destinationSlug, setDestinationSlug] = useState<string | null>(initialDestination?.slug ?? null);
  const [destinationError, setDestinationError] = useState('');
  const [tripType, setTripType] = useState(trip?.tripType ?? 'city');
  const [startDate, setStartDate] = useState(trip?.startDate ?? '');
  const [endDate, setEndDate] = useState(trip?.endDate ?? '');
  const [travelers, setTravelers] = useState(trip?.travelers ?? 2);
  const [budget, setBudget] = useState(trip ? String(trip.budget) : '');
  const [currency, setCurrency] = useState(trip?.currency ?? 'HUF');
  const [description, setDescription] = useState(trip?.description ?? '');

  const tripTypes: { value: string; label: string }[] = [
    { value: 'city', label: 'Városlátogatás' },
    { value: 'culture', label: 'Kulturális körút' },
    { value: 'beach', label: 'Tengerparti pihenés' },
    { value: 'nature', label: 'Természet és túrázás' },
    { value: 'food', label: 'Gasztronómiai utazás' },
    { value: 'romantic', label: 'Romantikus kiruccanás' },
    { value: 'family', label: 'Családi nyaralás' },
    { value: 'business', label: 'Üzleti út' },
  ];

  const selectedDestination = matchDestination(destinations, destinationName, destinationSlug, trip?.country);
  const keepsLegacyDestination = Boolean(trip && !destinationSlug && destinationName.trim() === trip.destinationName.trim());
  const submitTrip = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setError('');
    setDestinationError('');
    if (!selectedDestination && !keepsLegacyDestination) {
      setDestinationError(destinationSelectionError);
      event.currentTarget.querySelector<HTMLInputElement>('#tripDestination')?.focus();
      return;
    }
    if (endDate && startDate && endDate < startDate) {
      setError('Az utazás vége nem lehet korábbi a kezdeténél.');
      return;
    }
    setSubmitting(true);
    try {
      const values = {
        name: name.trim(),
        destinationSlug: selectedDestination?.slug,
        destinationName: selectedDestination?.name ?? destinationName.trim(),
        country: selectedDestination?.country ?? trip?.country ?? null,
        tripType,
        startDate,
        endDate,
        travelers,
        budget: Number(budget || 0),
        currency,
        description: description.trim() || null,
      };
      if (trip) await updateTrip(trip.id, values);
      else await createTrip(values);
      void getTrips().then(onTripsUpdated).catch(() => {});
      window.location.hash = returnPath;
    } catch (requestError) {
      setError(requestError instanceof ApiError ? requestError.message : (trip ? 'A változtatások mentése nem sikerült.' : 'Az utazás létrehozása nem sikerült.'));
    } finally {
      setSubmitting(false);
    }
  };

  const parseIsoDate = (value: string) => value ? new Date(`${value}T00:00:00`) : null;
  const start = parseIsoDate(startDate);
  const end = parseIsoDate(endDate);
  const days = start && end && end >= start
    ? Math.round((end.getTime() - start.getTime()) / 86400000) + 1
    : null;
  const numericBudget = Number(budget || 0);
  const currencyLabels: Record<string, string> = { HUF: 'Ft', EUR: '€', USD: '$', GBP: '£', CHF: 'CHF' };
  const formatMoney = (amount: number) => `${new Intl.NumberFormat('hu-HU', { maximumFractionDigits: amount % 1 === 0 ? 0 : 2 }).format(amount)} ${currencyLabels[currency] ?? currency}`;
  const perDay = days && numericBudget > 0 ? numericBudget / days / travelers : null;
  const tripTypeLabel = tripTypes.find((type) => type.value === tripType)?.label ?? '–';
  const previewImage = destinationImageUrl(selectedDestination?.imageRef, 700);

  useEffect(() => {
    const alignTip = () => {
      if (!layoutRef.current || !currencyRef.current || !tipRef.current) return;
      const layoutStyle = window.getComputedStyle(layoutRef.current);
      if (layoutStyle.gridTemplateColumns.split(' ').length < 2) {
        tipRef.current.style.marginTop = '';
        return;
      }
      const aside = tipRef.current.parentElement;
      if (!aside) return;
      tipRef.current.style.marginTop = '';
      void tipRef.current.offsetHeight;
      const baseMargin = Number.parseFloat(window.getComputedStyle(tipRef.current).marginTop) || 30;
      const layoutTop = layoutRef.current.getBoundingClientRect().top;
      const currencyTop = currencyRef.current.getBoundingClientRect().top;
      const asideTop = aside.getBoundingClientRect().top;
      const tipTop = tipRef.current.getBoundingClientRect().top;
      const target = currencyTop - layoutTop;
      const current = tipTop - asideTop;
      tipRef.current.style.marginTop = `${Math.max(0, baseMargin + target - current)}px`;
    };

    alignTip();
    window.addEventListener('resize', alignTip);
    const observer = typeof ResizeObserver === 'undefined' ? null : new ResizeObserver(alignTip);
    if (observer && layoutRef.current) observer.observe(layoutRef.current);
    return () => {
      window.removeEventListener('resize', alignTip);
      observer?.disconnect();
    };
  }, [name, destinationName, tripType, startDate, endDate, travelers, budget, currency, description]);
  const durationHint = start && end && end < start
    ? 'A hazautazás nem lehet korábban, mint az indulás.'
    : days
      ? `${days} nap, ${days - 1} éjszaka`
      : 'Válaszd ki az indulás és a hazaérkezés napját.';

  return (
    <section className="view" data-view="trip-form">
      <header className="view-head">
        <div><button type="button" className="back-link" onClick={() => window.location.hash = returnPath}><Icon name="arrow-left" className="icon icon--sm" />Vissza</button><p className="eyebrow">{trip ? 'Utazás szerkesztése' : 'Új utazás'}</p><h1 className="view-title">{trip?.name ?? 'Hová utazol legközelebb?'}</h1><p className="view-sub">{trip ? 'A dátumok rövidítésekor a kieső napok programjai az utolsó napra kerülnek.' : 'Add meg az alapadatokat. A napi programokat, a szállást és a kiadásokat mentés után bármikor hozzáadhatod.'}</p></div>
        <Doodle name="map" className="doodle view-head__doodle view-head__doodle--map" />
      </header>

      <div className="form-layout" ref={layoutRef}>
        <form className="card form-card" onSubmit={submitTrip}>
          {error && <p className="form-alert" role="alert">{error}</p>}
          <fieldset className="form-section">
            <legend className="form-section__title">Alapadatok</legend>
            <div className="form-grid">
              <div className="field field--full"><label htmlFor="tripName">Utazás neve <span className="req" aria-hidden="true">*</span></label><input id="tripName" type="text" value={name} onChange={(event) => setName(event.target.value)} maxLength={80} required placeholder="pl. Tavaszi hosszú hétvége Rómában" /></div>
              <DestinationField id="tripDestination" required destinations={destinations} value={destinationName}
                selected={selectedDestination} error={destinationError}
                onSelect={(destination) => {
                  setDestinationName(destination.name);
                  setDestinationSlug(destination.slug);
                  setDestinationError('');
                }}
                onQuery={(text) => {
                  setDestinationName(text);
                  setDestinationSlug(null);
                  setDestinationError('');
                }}
              />
              <div className="field"><label htmlFor="tripType">Utazás típusa</label><select id="tripType" value={tripType} onChange={(event) => setTripType(event.target.value)}>{tripTypes.map((type) => <option key={type.value} value={type.value}>{type.label}</option>)}</select></div>
            </div>
          </fieldset>
          <fieldset className="form-section">
            <legend className="form-section__title">Időpont</legend>
            <div className="form-grid">
              <DateField id="tripStart" label={<><span>Indulás dátuma</span><span className="req" aria-hidden="true"> *</span></>} value={startDate} onChange={setStartDate} />
              <DateField id="tripEnd" label={<><span>Hazautazás dátuma</span><span className="req" aria-hidden="true"> *</span></>} value={endDate} onChange={setEndDate} min={startDate || undefined} />
            </div>
            <p className={`hint${start && end && end >= start ? ' is-ok' : start && end && end < start ? ' is-error' : ''}`}><Icon name="calendar" className="icon icon--sm" /><span>{durationHint}</span></p>
          </fieldset>
          <fieldset className="form-section">
            <legend className="form-section__title">Utazók és költségkeret</legend>
            <div className="form-grid form-grid--3">
              <div className="field"><label htmlFor="tripTravelers">Utazók száma <span className="req" aria-hidden="true">*</span></label><div className="stepper"><button type="button" className="stepper__btn" onClick={() => setTravelers((value) => Math.max(1, value - 1))} aria-label="Eggyel kevesebb utazó">−</button><input id="tripTravelers" type="number" min="1" max="20" value={travelers} onChange={(event) => setTravelers(Math.min(20, Math.max(1, Number(event.target.value) || 1)))} required /><button type="button" className="stepper__btn" onClick={() => setTravelers((value) => Math.min(20, value + 1))} aria-label="Eggyel több utazó">+</button></div></div>
              <div className="field"><label htmlFor="tripBudget">Tervezett költségkeret <span className="req" aria-hidden="true">*</span></label><input id="tripBudget" type="number" min="0" step="0.01" value={budget} onChange={(event) => setBudget(event.target.value)} placeholder="pl. 1500" required /></div>
              <div className="field"><label htmlFor="tripCurrency">Pénznem</label><select id="tripCurrency" ref={currencyRef} value={currency} onChange={(event) => setCurrency(event.target.value)}><option value="HUF">Forint (Ft)</option><option value="EUR">Euro (€)</option><option value="USD">Amerikai dollár ($)</option><option value="GBP">Angol font (£)</option><option value="CHF">Svájci frank (CHF)</option></select></div>
            </div>
          </fieldset>
          <fieldset className="form-section">
            <legend className="form-section__title">Megjegyzés</legend>
            <div className="field"><label htmlFor="tripDescription">Rövid leírás vagy személyes megjegyzés</label><textarea id="tripDescription" rows={3} maxLength={400} value={description} onChange={(event) => setDescription(event.target.value)} placeholder="Mit vársz ettől az úttól? Kivel mész, mire figyeljetek?" /><p className="field-help"><span>{description.length}</span> / 400 karakter</p></div>
          </fieldset>
          <div className="form-actions"><button type="button" className="btn btn--ghost" onClick={() => window.location.hash = returnPath}>Mégse</button><button type="submit" className="btn btn--primary" disabled={submitting}>{submitting ? 'Mentés…' : trip ? 'Változtatások mentése' : 'Utazás létrehozása'}</button></div>
        </form>

        <aside className="form-aside">
          <p className="eyebrow">Előnézet</p>
          <article className="preview-card">
            {previewImage ? (
              <div className="media preview-card__media"><img src={previewImage} alt={selectedDestination?.imageAlt ?? `${destinationName.trim()} látképe`} /></div>
            ) : (
              <div className="media media--fallback preview-card__media" data-label={destinationName.trim() || 'Úti cél'} />
            )}
            <div className="preview-card__body">
              <p className={`preview-card__title${name.trim() ? '' : ' is-placeholder'}`}>{name.trim() || 'Az utazás neve'}</p>
              <dl className="preview-facts">
                <dt>Úti cél</dt><dd>{destinationName.trim() || '–'}</dd>
                <dt>Időtartam</dt><dd>{days ? `${days} nap, ${days - 1} éj` : '–'}</dd>
                <dt>Utazók</dt><dd>{travelers} fő</dd>
                <dt>Keret</dt><dd>{numericBudget > 0 ? formatMoney(numericBudget) : '–'}</dd>
                <dt>Fejenként / nap</dt><dd>{perDay ? formatMoney(perDay) : '–'}</dd>
                <dt>Típus</dt><dd>{tripTypeLabel}</dd>
              </dl>
            </div>
          </article>
          <div className="tip-card" ref={tipRef}>
            <Icon name="sparkle" className="icon" />
            <div>
              <strong>Programötletek kellenének?</strong>
              <p>Az útitervgenerátor a leírásod alapján napi bontású tervet készít, amelyet utána szabadon szerkeszthetsz.</p>
              <button type="button" className="link-btn" onClick={() => window.location.hash = '#/generate'}>Útiterv generálása AI-val</button>
            </div>
          </div>
        </aside>
      </div>
    </section>
  );
}
