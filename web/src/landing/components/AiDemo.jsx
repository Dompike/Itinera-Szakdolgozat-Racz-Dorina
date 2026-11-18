import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Icon, Doodle, Media, Postmark } from './Primitives.jsx';
import { CATEGORIES, DEFAULT_PROMPT, SAMPLE_PROMPTS } from '../data/content.js';
import { buildPreview, formatEuro, parsePrompt } from '../lib/demo.js';

const LOAD_STEPS = ['Úti cél és időtartam felismerése', 'Programok összeállítása napokra', 'Költségek becslése'];
const STEP_MS = 650;

function Timeline({ items }) {
  return (
    <ol className="tl">
      {items.map((it) => {
        const cat = CATEGORIES[it.cat] || CATEGORIES.sight;
        return (
          <li className="tl__item" key={`${it.t}-${it.title}`}>
            <span className="tl__time">{it.t}</span>
            <span className={`tl__icon tl__icon--${it.cat}`} title={cat.label}>
              <Icon name={cat.icon} />
              <span className="visually-hidden">{cat.label}</span>
            </span>
            <span className="tl__body">
              <strong>{it.title}</strong>
              <span>{it.place}</span>
            </span>
            {it.cost ? <span className="tl__cost">~{it.cost} €</span> : null}
          </li>
        );
      })}
    </ol>
  );
}

export default function AiDemo({ request, onAuth }) {
  const [prompt, setPrompt] = useState(DEFAULT_PROMPT);
  const [phase, setPhase] = useState('idle'); // idle | loading | done | nomatch
  const [step, setStep] = useState(0);
  const [result, setResult] = useState(null);
  const [error, setError] = useState('');
  const timers = useRef([]);
  const headingRef = useRef(null);
  const textareaRef = useRef(null);

  const clearTimers = () => {
    timers.current.forEach(clearTimeout);
    timers.current = [];
  };
  useEffect(() => clearTimers, []);

  const generate = useCallback((text) => {
    const value = text.trim();
    if (value.length < 8) {
      setError('Írj le legalább egy-két mondatot, vagy válassz egy mintát.');
      textareaRef.current?.focus();
      return;
    }
    setError('');
    clearTimers();
    setPhase('loading');
    setStep(0);
    LOAD_STEPS.forEach((_, i) => {
      if (i > 0) timers.current.push(setTimeout(() => setStep(i), i * STEP_MS));
    });
    timers.current.push(setTimeout(() => {
      const preview = buildPreview(value);
      setResult(preview);
      setPhase(preview ? 'done' : 'nomatch');
    }, LOAD_STEPS.length * STEP_MS + 150));
  }, []);

  // Az „Útiterv AI-val” gomb az úti célok kártyáiról: betölti a mintát és azonnal generál
  useEffect(() => {
    if (!request) return;
    setPrompt(request.prompt);
    generate(request.prompt);
  }, [request, generate]);

  // Eredménynél a fókusz a címre kerül, hogy a képernyőolvasó felolvassa
  useEffect(() => {
    if ((phase === 'done' || phase === 'nomatch') && headingRef.current) headingRef.current.focus({ preventScroll: true });
  }, [phase]);

  const reset = () => {
    clearTimers();
    setPhase('idle');
    setResult(null);
    setTimeout(() => textareaRef.current?.focus({ preventScroll: true }), 0);
  };

  const parsed = parsePrompt(prompt);
  const recognised = [
    parsed.dest && { icon: 'pin', text: parsed.dest.name },
    parsed.days && { icon: 'calendar', text: `${parsed.days} nap` },
    parsed.travelers && { icon: 'users', text: parsed.travelers === 1 ? '1 fő' : `${parsed.travelers} fő` },
  ].filter(Boolean);

  return (
    <section className="card demo" id="demo" aria-labelledby="demo-title">
      <span className="tape tape--center" aria-hidden="true" />

      {phase === 'idle' && (
        <form
          className="demo__form"
          onSubmit={(e) => { e.preventDefault(); generate(prompt); }}
          noValidate
        >
          <div className="field">
            <label htmlFor="demo-prompt" className="label-strong" id="demo-title">Írd le saját szavaiddal</label>
            <textarea
              id="demo-prompt"
              ref={textareaRef}
              rows={4}
              maxLength={600}
              value={prompt}
              aria-invalid={error ? 'true' : undefined}
              aria-describedby="demo-help demo-error"
              onChange={(e) => { setPrompt(e.target.value); if (error) setError(''); }}
              placeholder="pl. Négynapos barcelonai hétvége négy főre, sok tapasszal és egy kis tengerparttal."
            />
            <p className="field-error" id="demo-error" role="alert">{error}</p>
            <div className="demo__recognised" id="demo-help" aria-live="polite">
              {recognised.length > 0 ? (
                <>
                  <span className="demo__recognised-label"><Icon name="sparkle" className="icon icon--sm" />Felismertem:</span>
                  {recognised.map((r) => (
                    <span className="chip chip--outline" key={r.text}><Icon name={r.icon} />{r.text}</span>
                  ))}
                </>
              ) : (
                <span className="field-help">Írd bele az úti célt, az időtartamot és a létszámot, a többit az AI kitalálja.</span>
              )}
            </div>
          </div>

          <div className="prompt-samples" role="group" aria-labelledby="demo-samples-title">
            <p className="prompt-samples__title" id="demo-samples-title">
              <Icon name="sparkle" className="icon icon--sm" />Nincs ötleted? Próbálj ki egy mintát
            </p>
            <div className="prompt-samples__chips">
              {SAMPLE_PROMPTS.map((s) => (
                <button
                  key={s.key}
                  type="button"
                  className={`chip chip--button ${prompt === s.prompt ? 'is-active' : ''}`.trim()}
                  aria-pressed={prompt === s.prompt}
                  onClick={() => setPrompt(s.prompt)}
                >
                  {s.label}
                </button>
              ))}
            </div>
          </div>

          <button type="submit" className="btn btn--ai btn--lg btn--block">
            <Icon name="sparkle" />Útiterv generálása
          </button>
          <p className="form-note">
            <Icon name="info" className="icon icon--sm" />
            Fiók nélkül egy rövid előnézetet kapsz. A bemutató szimulált: előre elkészített mintákból áll össze a megadott adatok alapján.
          </p>
        </form>
      )}

      {phase === 'loading' && (
        <div className="demo__loading" role="status" aria-live="polite">
          <svg className="demo__flight" viewBox="0 0 300 90" aria-hidden="true" focusable="false">
            <path className="demo__flight-path" d="M10 70C60 70 70 20 130 30s60 50 110 12" />
            <circle className="demo__flight-dot" cx="10" cy="70" r="4" />
          </svg>
          <h2 className="demo__loading-title">Összeállítom az útitervet…</h2>
          <ul className="load-steps">
            {LOAD_STEPS.map((label, i) => {
              const state = i < step ? 'is-done' : i === step ? 'is-active' : '';
              return (
                <li className={`load-step ${state}`.trim()} key={label}>
                  <span className="load-step__icon" aria-hidden="true">
                    {i < step ? <Icon name="check" /> : <span className="load-step__dot" />}
                  </span>
                  {label}
                </li>
              );
            })}
          </ul>
          <div className="load-skeleton" aria-hidden="true">
            <div className="skeleton" /><div className="skeleton" /><div className="skeleton" />
          </div>
        </div>
      )}

      {phase === 'nomatch' && (
        <div className="demo__gate demo__gate--solo" aria-live="polite">
          <Doodle name="map" className="demo__gate-doodle" />
          <h2 className="demo__result-title" tabIndex={-1} ref={headingRef}>Ehhez az úti célhoz a bemutató nem tartalmaz mintát</h2>
          <p>
            Fiókkal az AI bármilyen úti célra készít tervet. Itt a minták közül választhatsz: Róma, Párizs, Barcelona,
            Lisszabon, Svájci Alpok vagy Szantorini.
          </p>
          <div className="button-row">
            <button type="button" className="btn btn--primary" onClick={() => onAuth('register', { prompt })}>Fiók létrehozása</button>
            <button type="button" className="btn btn--ghost" onClick={reset}>Másik leírás</button>
          </div>
        </div>
      )}

      {phase === 'done' && result && (
        <div className="demo__result" aria-live="polite">
          <header className="demo__result-head">
            <Postmark top="Itinera" main="AI" bottom="előnézet" className="postmark--sm demo__postmark" />
            <p className="eyebrow eyebrow--ai"><Icon name="sparkle" className="icon icon--sm" />Generált útiterv</p>
            <h2 className="demo__result-title" tabIndex={-1} ref={headingRef}>
              {result.days} nap {result.dest.name === 'Svájci Alpok' ? 'a Svájci Alpokban' : `– ${result.dest.name}`}
            </h2>
            <p className="demo__summary">{result.dest.intro}</p>
            <div className="demo__chips">
              <span className="chip"><Icon name="users" />{result.travelers === 1 ? '1 fő' : `${result.travelers} fő`}</span>
              <span className="chip"><Icon name={result.dest.style.icon} />{result.dest.style.label}</span>
              <span className="chip"><Icon name="clock" />{result.dest.pace} tempó</span>
              {result.dest.interests.map((x, i) => (
                <span key={x} className={`chip chip--interest chip--${['mustard', 'rose', 'sky'][i % 3]} ${i % 2 ? 'chip--tilt-right' : ''}`.trim()}>{x}</span>
              ))}
            </div>
          </header>

          <div className="demo__days">
            {result.dest.plan.map((day, i) => (
              <section className="demo__day" key={day.title} aria-label={`${i + 1}. nap`}>
                <h3 className="demo__day-title">{i + 1}. nap <small>{day.title}</small></h3>
                <Timeline items={day.items} />
              </section>
            ))}

            <div className="demo__gate">
              <div className="demo__locked" aria-hidden="true">
                <div className="skeleton" /><div className="skeleton" /><div className="skeleton" />
              </div>
              <div className="demo__gate-body">
                <span className="demo__lock"><Icon name="lock" /></span>
                <p className="demo__gate-title">
                  {result.days > 2 ? `Még ${result.days - 2} nap vár a fiókodban` : 'A teljes terv a fiókodban nyílik meg'}
                </p>
                <p className="demo__gate-text">
                  Fiókkal a teljes útitervet elmentheted, szerkesztheted, és hozzáadhatod a költségvetést, a térképet és a csomaglistát is.
                </p>
              </div>
            </div>
          </div>

          <footer className="demo__result-foot">
            <div className="demo__estimate">
              <span className="demo__estimate-label">Becsült költség</span>
              <span className="demo__estimate-value">~{formatEuro(result.estimate)}</span>
              <span className="demo__estimate-sub">
                {result.travelers === 1 ? '1 fő' : `${result.travelers} fő`}, {result.days} nap, szállással és étkezéssel
                {(result.daysAssumed || result.travelersAssumed) ? ' · hiányzó adatnál mintaértékkel' : ''}
              </span>
            </div>
            <div className="button-row">
              <button type="button" className="btn btn--primary" onClick={() => onAuth('register', { prompt })}>
                Mentés és szerkesztés
              </button>
              <button type="button" className="btn btn--ghost" onClick={reset}>
                <Icon name="refresh" />Új leírás
              </button>
            </div>
          </footer>
        </div>
      )}
    </section>
  );
}
