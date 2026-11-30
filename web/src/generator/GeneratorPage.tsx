import { useCallback, useEffect, useLayoutEffect, useRef, useState, type FormEvent, type ReactNode } from 'react';
import type { Destination } from '../api/destinations.ts';
import { DestinationField, destinationSelectionError, matchDestination } from '../components/DestinationField.tsx';
import type { User } from '../api/auth.ts';
import { ApiError } from '../api/client.ts';
import { requestItinerary, type ItineraryRequest, type TravelPace, type TravelStyle } from '../api/itineraries.ts';
import { saveGeneratedTrip, type ActivityInput, type TripDetailActivity } from '../api/trips.ts';
import { Doodle, Icon, type IconName } from '../components/Graphics.tsx';
import { Toast, ToastRegion, type Notice } from '../components/Toast.tsx';
import { ActivityDialog, nextActivityTime, type ActivityDialogState } from '../pages/ItineraryTab.tsx';
import { EmptyGeneratorResult, GeneratorLoading, GeneratorResult, LOADING_STEPS } from './GeneratorResult.tsx';
import { createPlan, updatePlanActivities, type Plan } from './plan.ts';
import {
  addDays, applyParsed, catalogPreferences, CURRENCIES, DEFAULT_PROMPT, diffDays,
  INTERESTS, PACES, parseDate, parseTravelRequest, roundBudget, SAMPLES, TRAVEL_STYLES,
} from './formData.js';

export type GeneratorEntry = { prompt: string; mode: 'destination' | 'generate'; destinationSlug?: string };

type Fields = {
  prompt: string;
  destination: string;
  startDate: string;
  endDate: string;
  travelers: string;
  budget: string;
  currency: string;
  style: TravelStyle;
  interests: string[];
  pace: TravelPace;
};

type FieldName = 'destination' | 'startDate' | 'endDate' | 'travelers' | 'budget';
type Errors = Partial<Record<FieldName, string>>;
type ExplicitFields = Partial<Record<Exclude<FieldName, 'destination'> | 'style' | 'pace' | 'interests', boolean>>;

function readInput(fields: Fields, explicit: ExplicitFields, destination: Destination | undefined) {
  const prompt = fields.prompt.trim();
  const useForm = !prompt;
  const input: ItineraryRequest = {
    prompt,
    destinationSlug: destination?.slug ?? null,
    destination: destination?.name ?? null,
    startDate: (useForm || explicit.startDate) && fields.startDate ? fields.startDate : null,
    endDate: (useForm || explicit.endDate) && fields.endDate ? fields.endDate : null,
    travelers: useForm || explicit.travelers ? Number(fields.travelers) : null,
    budget: (useForm || explicit.budget) && fields.budget !== '' ? Number(fields.budget) : null,
    currency: fields.currency,
    style: useForm || explicit.style ? fields.style : null,
    pace: useForm || explicit.pace ? fields.pace : null,
    interests: useForm || explicit.interests ? fields.interests : null,
    defaults: {
      travelers: Number(fields.travelers) || 2, style: fields.style, pace: fields.pace, interests: fields.interests,
    },
  };
  const errors: Errors = {};
  if (!destination && (useForm || fields.destination.trim())) errors.destination = destinationSelectionError;
  if (input.startDate && input.endDate) {
    const days = diffDays(parseDate(input.startDate), parseDate(input.endDate)) + 1;
    if (days < 1) errors.endDate = 'Az utazás vége nem lehet a kezdete előtt.';
    if (days > 14) errors.endDate = 'Legfeljebb 14 napos útiterv készíthető.';
  }
  if (input.travelers !== null && (!Number.isInteger(input.travelers) || input.travelers < 1 || input.travelers > 12)) {
    errors.travelers = 'Az utazók száma 1 és 12 között lehet.';
  }
  if (input.budget !== null && (!Number.isFinite(input.budget) || input.budget < 0 || input.budget > 9999999999.99)) {
    errors.budget = 'A költségkeret 0 és 9 999 999 999,99 közötti összeg lehet.';
  }
  return { input, errors };
}

function Field({ name, id, label, error, children }: {
  name: FieldName; id: string; label: string; error?: string; children: ReactNode;
}) {
  return <div className={`field${name === 'destination' ? ' field--full' : ''}`}>
    <label htmlFor={id}>{label}</label>
    {children}
    <p className="field-error" id={`${id}-error`}>{error}</p>
  </div>;
}

export function GeneratorPage({ user, destinations, entry, prefill, onSaved }: {
  user: User | null;
  destinations: Destination[];
  entry: GeneratorEntry | null;
  prefill: string;
  onSaved: (id: string) => void;
}) {
  const [initial] = useState(() => {
    const prompt = (entry?.prompt || prefill || DEFAULT_PROMPT).slice(0, 600);
    const preferredCurrency = user?.defaultCurrency ?? 'HUF';
    const selected = matchDestination(destinations, '', entry?.destinationSlug);
    const fields: Fields = {
      prompt, destination: selected?.name ?? '',
      startDate: '', endDate: '', travelers: '2', budget: '',
      currency: CURRENCIES.includes(preferredCurrency) ? preferredCurrency : 'HUF',
      style: user?.travelStyle && Object.hasOwn(TRAVEL_STYLES, user.travelStyle) ? user.travelStyle as TravelStyle : 'culture',
      interests: ['history', 'food', 'hidden'],
      pace: user?.pace && Object.hasOwn(PACES, user.pace) ? user.pace as TravelPace : 'balanced',
    };
    return { fields, auto: entry?.mode === 'generate' ? readInput(fields, {}, selected).input : null };
  });
  const [fields, setFields] = useState<Fields>(initial.fields);
  const [destinationSlug, setDestinationSlug] = useState(entry?.destinationSlug ?? null);
  const selectedDestination = matchDestination(destinations, fields.destination, destinationSlug);
  const [chips, setChips] = useState<string[] | null>(null);
  const [errors, setErrors] = useState<Errors>({});
  const [plan, setPlan] = useState<Plan | null>(null);
  const [loadingStep, setLoadingStep] = useState<number | null>(initial.auto ? 0 : null);
  const [generationError, setGenerationError] = useState('');
  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState('');
  const [notice, setNotice] = useState<{ id: number; data: Notice } | null>(null);
  const [dialog, setDialog] = useState<ActivityDialogState | null>(null);
  const explicit = useRef<ExplicitFields>({});
  const manual = useRef<Partial<Record<keyof Fields, boolean>>>({});
  const activeRequest = useRef<AbortController | null>(null);
  const resultRef = useRef<HTMLElement>(null);
  const formRef = useRef<HTMLFormElement>(null);
  const dividerRef = useRef<HTMLParagraphElement>(null);
  const shouldScroll = useRef(false);
  const motionReduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const loading = loadingStep !== null;
  const stepMs = motionReduced ? 200 : 1200;
  const days = plan ? Object.keys(plan.trip.dayTitles).map(Number) : [];

  const run = useCallback(async (input: ItineraryRequest) => {
    if (activeRequest.current) return;
    const controller = new AbortController();
    activeRequest.current = controller;
    setGenerationError('');
    setSaveError('');
    setLoadingStep(0);
    try {
      const result = await requestItinerary(input, controller.signal);
      if (controller.signal.aborted) return;
      shouldScroll.current = true;
      setPlan(createPlan(result, input));
    } catch (error) {
      if (controller.signal.aborted) return;
      setGenerationError(error instanceof ApiError ? error.message : 'Az útiterv elkészítése nem sikerült.');
      if (window.matchMedia('(max-width: 1100px)').matches) {
        resultRef.current?.scrollIntoView({ block: 'start' });
      }
    } finally {
      if (activeRequest.current === controller) {
        activeRequest.current = null;
        setLoadingStep(null);
      }
    }
  }, []);

  useEffect(() => {
    const input = initial.auto;
    const timer = input ? window.setTimeout(() => { void run(input); }, 0) : undefined;
    return () => {
      if (timer !== undefined) window.clearTimeout(timer);
      const controller = activeRequest.current;
      activeRequest.current = null;
      controller?.abort();
    };
  }, [initial.auto, run]);

  useEffect(() => {
    if (loadingStep === null || loadingStep === LOADING_STEPS - 1) return;
    const timer = window.setTimeout(() => setLoadingStep(loadingStep + 1), stepMs);
    return () => window.clearTimeout(timer);
  }, [loadingStep, stepMs]);

  useEffect(() => {
    if (!plan || loading || !shouldScroll.current) return;
    shouldScroll.current = false;
    setNotice((current) => ({
      id: (current?.id ?? 0) + 1,
      data: { type: 'ai', message: 'Elkészült az útiterv. Nézd át, és mentsd el, ha tetszik.' },
    }));
    if (window.matchMedia('(max-width: 1100px)').matches) {
      resultRef.current?.scrollIntoView({ behavior: motionReduced ? 'instant' : 'smooth', block: 'start' });
    }
  }, [plan, loading, motionReduced]);

  const hasResult = Boolean(plan && !loading);
  useLayoutEffect(() => {
    const form = formRef.current;
    const divider = dividerRef.current;
    const section = resultRef.current?.querySelector<HTMLElement>('.gen-plan__section--notice');
    const notice = section?.firstElementChild;
    const layout = form?.parentElement;
    const planElement = section?.parentElement;
    if (!hasResult || !form || !divider || !section || !notice || !layout || !planElement) return;

    const align = () => {
      section.style.paddingBlock = '';
      divider.style.marginTop = '';
      if (getComputedStyle(layout).gridTemplateColumns.trim().split(/\s+/).length < 2) return;
      const line = divider.getBoundingClientRect();
      const target = line.top + line.height / 2 - section.getBoundingClientRect().top;
      const border = parseFloat(getComputedStyle(section).borderBottomWidth) || 0;
      const padding = Math.max(16, (target - notice.getBoundingClientRect().height - border) / 2);
      section.style.paddingBlock = `${padding}px`;
      const overflow = section.getBoundingClientRect().bottom - border / 2 - line.top - line.height / 2;
      if (overflow > 0.5) divider.style.marginTop = `${parseFloat(getComputedStyle(divider).marginTop) + overflow}px`;
    };
    const observer = new ResizeObserver(align);
    observer.observe(form);
    observer.observe(planElement);
    align();
    return () => {
      observer.disconnect();
      section.style.paddingBlock = '';
      divider.style.marginTop = '';
    };
  }, [hasResult]);

  function change<K extends keyof Fields>(key: K, value: Fields[K]) {
    manual.current[key] = true;
    setFields((current) => ({ ...current, [key]: value }));
    if (key in errors) setErrors((current) => ({ ...current, [key]: undefined }));
    if (generationError) setGenerationError('');
    if (key === 'prompt') setChips(null);
    else if (key !== 'currency' && key !== 'destination') {
      explicit.current = { ...explicit.current, [key]: true };
    }
  }

  function changeStartDate(startDate: string) {
    change('startDate', startDate);
    if (startDate && (!fields.endDate || fields.endDate < startDate)) {
      explicit.current.endDate = true;
      setFields((current) => ({ ...current, endDate: startDate }));
    }
    setErrors((current) => ({ ...current, endDate: undefined }));
  }

  function fill(prompt: string) {
    const parsed = parseTravelRequest(prompt, destinations);
    const locked = { ...manual.current };
    const preserveDestination = Boolean(destinationSlug && selectedDestination && (locked.destination || entry?.destinationSlug === destinationSlug));
    const recognizedDestination = parsed.destination
      ? matchDestination(destinations, parsed.destination, parsed.destinationSlug)
      : undefined;
    const destination = preserveDestination || !parsed.destination ? selectedDestination : recognizedDestination;
    const suggested = catalogPreferences(parsed, destination);
    const style = parsed.style ?? suggested.style;
    const interests = parsed.interests.length ? parsed.interests : suggested.interests;
    if (!preserveDestination && parsed.destination) setDestinationSlug(recognizedDestination?.slug ?? null);
    setFields((current) => {
      const next: Fields = applyParsed({ ...current, prompt }, { ...parsed, style, interests });
      next.destination = !preserveDestination && parsed.destination
        ? recognizedDestination?.name ?? ''
        : current.destination;
      const preserved = Object.fromEntries(
        Object.keys(locked).filter((key) => key !== 'prompt' && key !== 'destination')
          .map((key) => [key, current[key as keyof Fields]]),
      );
      const filled = { ...next, ...preserved };
      if (filled.startDate && filled.endDate && filled.endDate < filled.startDate) {
        if (locked.endDate) filled.startDate = filled.endDate;
        else filled.endDate = filled.startDate;
      }
      return filled;
    });
    const chosen = explicit.current;
    const hasDates = parsed.dateRange || (parsed.dateRange === undefined && (parsed.days || parsed.month >= 0));
    if (hasDates) chosen.startDate = chosen.endDate = true;
    if (parsed.travelers) chosen.travelers = true;
    if (parsed.budget !== undefined || parsed.budgetLevel) chosen.budget = true;
    if (style) chosen.style = true;
    if (parsed.pace) chosen.pace = true;
    if (interests.length) chosen.interests = true;
    const filledDestination = recognizedDestination
      && (!preserveDestination || selectedDestination?.slug === recognizedDestination.slug);
    const chips = parsed.chips.filter((chip) => !chip.startsWith('Úti cél:') || filledDestination);
    if (style && !locked.style) {
      chips.push(`Stílus: ${TRAVEL_STYLES[style as TravelStyle].label}${parsed.style ? '' : ' (katalógus)'}`);
    }
    if (!locked.interests) {
      chips.push(...interests.map((key) => `${INTERESTS[key as keyof typeof INTERESTS]}${parsed.interests.length ? '' : ' (katalógus)'}`));
    }
    setChips(chips);
    setErrors({});
    setGenerationError('');
  }

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (loading || saving) return;
    const { input, errors: validation } = readInput(fields, explicit.current, selectedDestination);
    setErrors(validation);
    const firstError = Object.keys(validation)[0];
    if (firstError) {
      setNotice((current) => ({ id: (current?.id ?? 0) + 1, data: { type: 'error', message: 'Ellenőrizd a kiemelt mezőket.' } }));
      const control = event.currentTarget.elements.namedItem(firstError);
      if (control instanceof HTMLElement) control.focus();
      return;
    }
    void run(input);
  }

  function fieldProps(name: FieldName, id: string) {
    return {
      id, name, value: fields[name], 'aria-invalid': errors[name] ? true : undefined, 'aria-describedby': `${id}-error`,
      onChange: (event: React.ChangeEvent<HTMLInputElement>) => change(name, event.currentTarget.value),
    };
  }

  function stepTravelers(delta: number) {
    change('travelers', String(Math.min(12, Math.max(1, (Number(fields.travelers) || 1) + delta))));
  }

  function editActivities(update: (activities: TripDetailActivity[]) => TripDetailActivity[]) {
    setPlan((current) => current && updatePlanActivities(current, update(current.trip.activities)));
    setSaveError('');
  }

  function saveActivity(input: ActivityInput, id?: string) {
    editActivities((activities) => {
      const existing = activities.find((activity) => activity.id === id);
      const activity = { ...input, id: id ?? crypto.randomUUID(), isAi: existing?.isAi ?? false, sortOrder: existing?.sortOrder ?? activities.length };
      return [...activities.filter((row) => row.id !== id), activity].sort((a, b) =>
        a.dayNumber - b.dayNumber || a.startTime.localeCompare(b.startTime) || a.sortOrder - b.sortOrder);
    });
    setDialog(null);
  }

  function moveActivity(day: number, from: number, to: number) {
    if (from === to) return;
    editActivities((activities) => {
      const items = activities.filter((item) => item.dayNumber === day);
      const times = items.map((item) => item.startTime);
      const [moved] = items.splice(from, 1);
      items.splice(to, 0, moved);
      let index = 0;
      return activities.map((item) => {
        if (item.dayNumber !== day) return item;
        const order = index++;
        return { ...items[order], startTime: times[order], sortOrder: order };
      });
    });
  }

  async function save() {
    if (!plan || saving) return;
    if (!plan.trip.activities.length) {
      setSaveError('Az útiterv üres. Adj hozzá legalább egy programot, vagy generáld újra.');
      return;
    }
    setSaving(true);
    setSaveError('');
    const { trip, input } = plan;
    try {
      const { tripId } = await saveGeneratedTrip({
        name: trip.name.trim() || `${trip.destination.slice(0, 69)} – útiterv`,
        destinationSlug: trip.destinationSlug,
        destinationName: trip.destination,
        country: trip.country,
        tripType: trip.type,
        startDate: trip.startDate,
        endDate: trip.endDate,
        currency: trip.currency,
        travelers: trip.travelers,
        budget: input.budget ?? roundBudget(plan.estimate.total, trip.currency),
        description: plan.summary.slice(0, 400),
        days: days.map((day) => ({
          title: trip.dayTitles[day],
          activities: trip.activities.filter(({ dayNumber }) => dayNumber === day).map((activity) => ({
            dayNumber: activity.dayNumber, title: activity.title, location: activity.location, startTime: activity.startTime,
            durationMin: activity.durationMin, category: activity.category, cost: Number(activity.cost), note: activity.note, isAi: activity.isAi,
          })),
        })),
      });
      onSaved(tripId);
    } catch (error) {
      setSaveError(error instanceof ApiError ? error.message : 'Az útiterv mentése nem sikerült.');
    } finally {
      setSaving(false);
    }
  }

  return <section className="view" aria-labelledby="generator-title">
    <header className="view-head">
      <div>
        <p className="eyebrow eyebrow--ai"><Icon name="sparkle" className="icon icon--sm" />AI-útitervgenerátor</p>
        <h1 className="view-title" id="generator-title">Mondd el, milyen utazásra vágysz</h1>
        <p className="view-sub">Az Itinera a leírásodból strukturált, napi bontású útitervet készít. Az eredmény kiindulópont: minden programját szerkesztheted, mielőtt elmented.</p>
      </div>
      <Doodle name="balloon" className="doodle view-head__doodle view-head__doodle--balloon" />
    </header>

    <div className="gen-layout">
      <form id="gen-form" ref={formRef} className="card gen-form" onSubmit={submit} noValidate>
        <span className="tape tape--center" aria-hidden="true" />
        <div className="field">
          <label htmlFor="gen-prompt" className="label-strong">Írd le saját szavaiddal</label>
          <textarea id="gen-prompt" name="prompt" rows={4} maxLength={600} value={fields.prompt} onChange={(event) => change('prompt', event.currentTarget.value)} />
          <div className="prompt-autofill">
            <button type="button" className="btn btn--secondary btn--sm" onClick={() => fill(fields.prompt)}><Icon name="sliders" className="icon icon--sm" />Mezők kitöltése a leírásból</button>
            <span className="field-help">A leírásból a stílust és az érdeklődési köröket is kitölti. Ha ezek hiányoznak, az úti cél katalógusleírásából ad javaslatot.</span>
          </div>
          <div className="parsed" id="gen-parsed" hidden={chips === null} aria-live="polite">
            {chips && (chips.length ? <>
              <p className="parsed__title"><Icon name="check" className="icon icon--sm" />Felismert adatok, átvezetve az űrlapra:</p>
              <div className="parsed__chips">{chips.map((chip) => <span className="chip" key={chip}>{chip}</span>)}</div>
            </> : <p className="parsed__title"><Icon name="info" className="icon icon--sm" />Nem találtam felismerhető adatot. Írd bele például az úti célt, a napok és az utazók számát.</p>)}
          </div>
        </div>

        <div className="prompt-samples" role="group" aria-labelledby="gen-samples-title">
          <div className="prompt-samples__head">
            <p className="prompt-samples__title" id="gen-samples-title"><Icon name="sparkle" className="icon icon--sm" />Nincs ötleted? Tölts be egy mintát</p>
            <p className="field-help">A minta lecseréli a fenti leírást, és kitölti vele a mezőket is.</p>
          </div>
          <div className="prompt-samples__chips">{SAMPLES.map(({ label, prompt }) => <button key={label} type="button" className="chip chip--button" onClick={() => fill(prompt)}>{label}</button>)}</div>
        </div>

        <p className="divider gen-form__divider" ref={dividerRef}>Az utazás adatai</p>

        <div className="form-grid">
          <div className="field--full">
            <DestinationField id="gen-destination" destinations={destinations} value={fields.destination}
              selected={selectedDestination} error={errors.destination}
              onQuery={(value) => { change('destination', value); setDestinationSlug(null); }}
              onSelect={(destination) => { change('destination', destination.name); setDestinationSlug(destination.slug); }}
            />
          </div>
          <Field name="startDate" id="gen-start" label="Utazás kezdete" error={errors.startDate}>
            <input {...fieldProps('startDate', 'gen-start')} type="date"
              onChange={(event) => changeStartDate(event.currentTarget.value)} />
          </Field>
          <Field name="endDate" id="gen-end" label="Utazás vége" error={errors.endDate}>
            <input {...fieldProps('endDate', 'gen-end')} type="date" min={fields.startDate || undefined} />
          </Field>
          <Field name="travelers" id="gen-travelers" label="Utazók száma" error={errors.travelers}>
            <div className="stepper">
              <button type="button" className="stepper__btn" aria-label="Eggyel kevesebb utazó" onClick={() => stepTravelers(-1)}>−</button>
              <input {...fieldProps('travelers', 'gen-travelers')} type="number" min={1} max={12} inputMode="numeric" />
              <button type="button" className="stepper__btn" aria-label="Eggyel több utazó" onClick={() => stepTravelers(1)}>+</button>
            </div>
          </Field>
          <Field name="budget" id="gen-budget" label="Költségkeret" error={errors.budget}>
            <div className="input-group input-group--select">
              <input {...fieldProps('budget', 'gen-budget')} type="number" min={0} step={1} inputMode="decimal" placeholder="nem kötelező" />
              <select id="gen-currency" name="currency" className="currency-select" aria-label="Pénznem" value={fields.currency} onChange={(event) => change('currency', event.currentTarget.value)}>
                {CURRENCIES.map((currency) => <option key={currency}>{currency}</option>)}
              </select>
            </div>
          </Field>
        </div>

        <fieldset className="chip-fieldset">
          <legend>Utazási stílus</legend>
          <div className="chip-options" id="gen-styles">{Object.entries(TRAVEL_STYLES).map(([key, { label, icon }]) => <label key={key} className="chip-option">
            <input type="radio" name="style" value={key} checked={fields.style === key} onChange={() => change('style', key as TravelStyle)} />
            <span><Icon name={icon as IconName} />{label}</span>
          </label>)}</div>
        </fieldset>

        <fieldset className="chip-fieldset">
          <legend>Érdeklődési körök <span className="legend-help">több is választható</span></legend>
          <div className="chip-options" id="gen-interests">{Object.entries(INTERESTS).map(([key, label]) => <label key={key} className="chip-option">
            <input type="checkbox" name="interests" value={key} checked={fields.interests.includes(key)} onChange={(event) => change('interests', event.currentTarget.checked
              ? [...fields.interests, key] : fields.interests.filter((interest) => interest !== key))} />
            <span>{label}</span>
          </label>)}</div>
        </fieldset>

        <fieldset className="chip-fieldset">
          <legend>Tempó</legend>
          <div className="pace-options" id="gen-pace">{Object.entries(PACES).map(([key, pace]) => <label key={key} className="pace-option">
            <input type="radio" name="pace" value={key} checked={fields.pace === key} onChange={() => change('pace', key as TravelPace)} />
            <span className="pace-option__card">
              <span className="pace-option__dots" aria-hidden="true">{[1, 2, 3].map((dot) => <i key={dot} className={dot <= pace.dots ? 'on' : undefined} />)}</span>
              <strong>{pace.label}</strong><small>{pace.desc}</small>
            </span>
          </label>)}</div>
        </fieldset>

        <button type="submit" className={`btn btn--ai btn--lg btn--block${loading ? ' is-loading' : ''}`} id="gen-submit" disabled={loading || saving}><Icon name="sparkle" />Útiterv generálása</button>
        <p className="form-note"><Icon name="info" className="icon icon--sm" />A leírást és az utazási adatokat a Groq dolgozza fel. Személyes adatot ne írj a leírásba.</p>
      </form>

      <section className="card gen-result" id="gen-result" ref={resultRef} aria-live="polite" aria-label="Generált útiterv">
        {generationError && <p className="form-alert gen-result__error" role="alert">{generationError}</p>}
        {loading ? <GeneratorLoading step={loadingStep} stepMs={stepMs} reducedMotion={motionReduced} /> : plan
          ? <GeneratorResult plan={plan} days={days} saving={saving} error={saveError}
            onName={(name) => setPlan({ ...plan, trip: { ...plan.trip, name } })} onSave={() => void save()}
            onRegenerate={() => void run(plan.request)} onDiscard={() => {
              setSaveError('');
              setPlan(null);
              setNotice((current) => ({ id: (current?.id ?? 0) + 1, data: { type: 'info', message: 'Az útitervet elvetetted.' } }));
            }}
            onAdd={(day) => setDialog({ kind: 'form', day })}
            onEdit={(activity) => setDialog({ kind: 'form', day: activity.dayNumber, activity })}
            onRemove={(activity) => setDialog({ kind: 'delete', activity })} onMove={moveActivity} />
          : <EmptyGeneratorResult />}
      </section>
    </div>
    {notice && <ToastRegion><Toast key={notice.id} notice={notice.data} /></ToastRegion>}
    {dialog && plan && <ActivityDialog state={dialog} days={days}
      dayLabel={(day) => `${day}. nap · ${addDays(parseDate(plan.trip.startDate), day - 1).toLocaleDateString('hu-HU', { month: 'short', day: 'numeric' })}`}
      defaultTime={dialog.kind === 'form' ? nextActivityTime(plan.trip.activities.filter(({ dayNumber }) => dayNumber === dialog.day).at(-1)) : '09:00'}
      currency={plan.trip.currency} pending={false} error="" onClose={() => setDialog(null)}
      onSave={saveActivity} onDelete={(id) => { editActivities((items) => items.filter((item) => item.id !== id)); setDialog(null); }} />}
  </section>;
}
