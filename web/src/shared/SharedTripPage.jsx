import { destinationImageUrl, destinationPhotoCreditsUrl } from '../utils/destinationImage.ts';
import React, { useEffect, useMemo, useState } from 'react';
import { Brand, Doodle, Icon, Media, Postmark } from '../landing/components/Primitives.jsx';
import { CATEGORIES } from '../landing/data/content.js';
import { formatTripMoney } from '../utils/money.ts';
import { SharedSkeleton, SharedStateScreen } from './SharedStates.jsx';

const fmt = (iso, opts) => new Intl.DateTimeFormat('hu-HU', { timeZone: 'UTC', ...opts }).format(new Date(`${iso}T00:00:00Z`));
const dateFormat = new Intl.DateTimeFormat('hu-HU', { timeZone: 'UTC', year: 'numeric', month: 'long', day: 'numeric' });
const dateRange = (a, b) => dateFormat.formatRange(new Date(a + 'T00:00:00Z'), new Date(b + 'T00:00:00Z'));

/** Az AI-prompt, amit a címzett a regisztráció után előtöltve kap (a kezdőlap/onboarding prefill-jével azonos mechanizmus). */
function buildPromptFromTrip(trip) {
  return `Tervezz nekem egy ${trip.days.length} napos utazást ide: ${trip.destination}, ${trip.travelers} főre. Utazástípus: ${trip.style}.`;
}

function Day({ day, index, showNotes, showCosts, currency }) {
  return (
    <section className="sh-day" id={`nap-${index + 1}`} aria-labelledby={`nap-${index + 1}-h`}>
      <header className="sh-day__head">
        <span className="sh-day__num" aria-hidden="true">{index + 1}</span>
        <div>
          <h3 id={`nap-${index + 1}-h`}>{index + 1}. nap{day.title && ` · ${day.title}`}</h3>
          <p>{fmt(day.date, { weekday: 'long', month: 'long', day: 'numeric' })}</p>
        </div>
      </header>
      {day.items.length === 0 && <p>Erre a napra még nincs program.</p>}
      <ol className="sh-tl">
        {day.items.map((it) => {
          const cat = CATEGORIES[it.cat] || CATEGORIES.sight;
          return (
            <li className="sh-tl__item" key={it.id}>
              <span className="sh-tl__time">{it.t}</span>
              <span className={`sh-tl__icon sh-tl__icon--${it.cat}`}><Icon name={cat.icon} /><span className="visually-hidden">{cat.label}</span></span>
              <span className="sh-tl__body">
                <strong>{it.title}</strong>
                <span className="sh-tl__place"><Icon name="pin" className="icon icon--sm" />{it.place}</span>
                {showNotes && it.note && <span className="sh-tl__note">{it.note}</span>}
              </span>
              {showCosts && it.cost ? <span className="sh-tl__cost">≈ {formatTripMoney(it.cost, currency)}</span> : null}
            </li>
          );
        })}
      </ol>
    </section>
  );
}

/**
 * A megosztott, csak olvasható útiterv oldala (a címzettnek, bejelentkezés nélkül).
 *  status  – 'ready' | 'loading' | 'notfound' | 'expired' | 'private'
 *  onAuth(mode, { prompt, copyTripId }) – 'register' | 'login'
 *  onHome() – vissza az Itinera kezdőlapjára
 * A tulajdonos beállításai (trip.share) döntenek: budget / stays / notes. Foglalási szám és dokumentum soha nincs a trip-ben.
 */
export default function SharedTripPage({ trip, status = 'ready', onAuth, onHome, token }) {
  const [active, setActive] = useState('nap-1');
  const ready = status === 'ready' && trip;
  const share = trip?.share || {};

  // Görgetés-követés: a napok navigációja jelzi, hol tart az olvasó
  useEffect(() => {
    if (!ready || !('IntersectionObserver' in window)) return undefined;
    const els = trip.days.map((_, i) => document.getElementById(`nap-${i + 1}`)).filter(Boolean);
    const io = new IntersectionObserver((entries) => {
      const vis = entries.filter((e) => e.isIntersecting).sort((a, b) => a.boundingClientRect.top - b.boundingClientRect.top)[0];
      if (vis) setActive(vis.target.id);
    }, { rootMargin: '-120px 0px -60% 0px' });
    els.forEach((el) => io.observe(el));
    return () => io.disconnect();
  }, [ready, trip]);

  const spent = useMemo(() => (trip?.budget ? trip.budget.categories.reduce((s, c) => s + c.amount, 0) : 0), [trip]);
  const budgetLimit = trip?.budgetLimit ?? null;
  const hasBudgetLimit = budgetLimit > 0;
  const hasExpenses = Boolean(trip?.budget);
  const remaining = hasBudgetLimit && hasExpenses ? Math.round((budgetLimit - spent) * 100) / 100 : null;
  const prompt = ready ? buildPromptFromTrip(trip) : '';
  const copyAction = () => onAuth?.('register', { copyTripId: token });
  const aiAction = () => onAuth?.('register', { prompt, generate: true });

  return (
    <div className="sh-page">
      <a className="skip-link" href="#sh-main" onClick={(event) => { event.preventDefault(); document.getElementById('sh-main')?.focus(); }}>Ugrás a tartalomhoz</a>
      <header className="sh-header">
        <div className="wrap sh-header__bar">
          <a href="#/" className="sh-header__brand" onClick={(e) => { if (onHome) { e.preventDefault(); onHome(); } }} aria-label="Itinera – kezdőlap"><Brand /></a>
          <div className="sh-header__actions">
            {ready && <button type="button" className="btn btn--ghost btn--sm sh-print" aria-label="Nyomtatás" onClick={() => window.print()}><Icon name="printer" /><span className="sh-hide-sm">Nyomtatás</span></button>}
            <button type="button" className="btn btn--ghost btn--sm sh-hide-sm" onClick={() => onAuth?.('login')}>Bejelentkezés</button>
            <button type="button" className="btn btn--primary btn--sm" onClick={() => onAuth?.('register')}>Regisztráció</button>
          </div>
        </div>
      </header>

      <main id="sh-main" tabIndex={-1} className="wrap sh-main">
        {status === 'loading' && <SharedSkeleton />}
        {['notfound', 'expired', 'private', 'error'].includes(status) && <SharedStateScreen status={status} onAuth={onAuth} onHome={onHome} />}

        {ready && (
          <>
            <section className="sh-hero" aria-labelledby="sh-title">
              <div className="sh-hero__text">
                <p className="sh-hero__by"><Icon name="share" className="icon icon--sm" />{trip.owner.name} megosztott veled egy útitervet</p>
                <h1 className="display sh-hero__title" id="sh-title">{trip.title}</h1>
                {trip.summary && <p className="lead">{trip.summary}</p>}
                <ul className="sh-hero__meta" aria-label="Az utazás adatai">
                  <li className="chip"><Icon name="pin" />{[trip.destination, trip.country].filter(Boolean).join(', ')}</li>
                  <li className="chip"><Icon name="calendar" />{dateRange(trip.start, trip.end)}</li>
                  <li className="chip"><Icon name="users" />{trip.travelers === 1 ? '1 fő' : `${trip.travelers} fő`}</li>
                  <li className="chip"><Icon name="landmark" />{trip.style}</li>
                </ul>
              </div>
              <figure className="sh-hero__photo">
                <span className="tape tape--center" aria-hidden="true" />
                <div className="polaroid">
                  <Media src={destinationImageUrl(trip.imageRef, 900)} label={trip.destination} alt={trip.imgAlt ?? ''} w={900} eager className="polaroid__photo" />
                  <figcaption className="polaroid__caption">
                    {trip.destination}
                    {trip.imageRef?.includes('wikimedia.org/') && <> · <a href={destinationPhotoCreditsUrl}>Fotó forrása</a></>}
                  </figcaption>
                </div>
                <Postmark top="Itinera" main="AI" bottom="útiterv" className="postmark--sm sh-hero__stamp" />
              </figure>
            </section>

            <div className="sh-layout">
              <aside className="sh-side" aria-label="Navigáció és műveletek">
                <nav className="sh-daynav" aria-label="Ugrás a napokhoz">
                  <p className="sh-daynav__title">Napok</p>
                  <ul>
                    {trip.days.map((d, i) => (
                      <li key={d.date}>
                        <a href={`#nap-${i + 1}`} onClick={(event) => {
                          event.preventDefault();
                          const id = `nap-${i + 1}`;
                          document.getElementById(id)?.scrollIntoView();
                          setActive(id);
                        }} aria-current={active === `nap-${i + 1}` ? 'true' : undefined} className={active === `nap-${i + 1}` ? 'is-active' : ''}>
                          <span>{i + 1}. nap</span><small>{fmt(d.date, { month: 'short', day: 'numeric' })}</small>
                        </a>
                      </li>
                    ))}
                  </ul>
                </nav>

                <div className="card sh-cta">
                  <Doodle name="balloon" className="sh-cta__doodle" />
                  <h2 className="sh-cta__title">Tetszik? Tervezd meg a sajátodat</h2>
                  <p>Írd le, hová vágysz, és az AI percek alatt összeállít egy hasonló útitervet.</p>
                  <button type="button" className="btn btn--ai btn--block" onClick={aiAction}><Icon name="sparkle" />Saját útiterv AI-val</button>
                  <button type="button" className="btn btn--ghost btn--block" onClick={copyAction}><Icon name="copy" />Másolat a fiókomba</button>
                </div>
              </aside>

              <div className="sh-content">
                <div className="sh-days">
                  {trip.days.map((d, i) => <Day key={d.date} day={d} index={i} showNotes={share.notes} showCosts={share.budget} currency={trip.currency} />)}
                </div>

                {share.stays && trip.stays?.length > 0 && (
                  <section className="sh-block" aria-labelledby="sh-stays">
                    <h2 id="sh-stays" className="sh-block__title"><Icon name="bed" />Szállás és közlekedés</h2>
                    <ul className="sh-stays">
                      {trip.stays.map((s, index) => (
                        <li key={index}>
                          <span className="sh-stays__icon"><Icon name={s.icon} /></span>
                          <span><strong>{s.name}</strong><span>{s.detail}</span></span>
                        </li>
                      ))}
                    </ul>
                  </section>
                )}

                {(hasExpenses || budgetLimit !== null) && (
                  <section className="sh-block" aria-labelledby="sh-budget">
                    <h2 id="sh-budget" className="sh-block__title"><Icon name="wallet" />Költségvetés</h2>
                    <dl className="sh-budget__figures">
                      {budgetLimit !== null && <div className="sh-budget__total">
                        <dt className="sh-budget__label">Teljes keret</dt>
                        <dd>{hasBudgetLimit ? formatTripMoney(budgetLimit, trip.currency) : 'Nincs megadva'}</dd>
                      </div>}
                      {hasExpenses && <div className="sh-budget__total">
                        <dt className="sh-budget__label">Rögzített kiadások</dt>
                        <dd>{formatTripMoney(spent, trip.currency)}</dd>
                      </div>}
                      {remaining !== null && <div className="sh-budget__total">
                        <dt className="sh-budget__label">{remaining < 0 ? 'Keret túllépése' : 'Fennmaradó összeg'}</dt>
                        <dd>{formatTripMoney(Math.abs(remaining), trip.currency)}</dd>
                      </div>}
                    </dl>
                    {hasExpenses && (trip.budget.categories.length ? <>
                      <h3>Kiadások kategóriánként</h3>
                      <ul className="sh-budget__rows">
                        {trip.budget.categories.map((category) => {
                          const percent = spent > 0 ? category.amount / spent * 100 : 0;
                          return <li key={category.label}>
                            <span className="sh-budget__row-head">
                              <span><Icon name={category.icon} className="icon icon--sm" />{category.label}</span>
                              <strong>{formatTripMoney(category.amount, trip.currency)}</strong>
                            </span>
                            <div className="bar" aria-hidden="true"><div className="bar__fill" style={{ width: `${percent}%` }} /></div>
                          </li>;
                        })}
                      </ul>
                    </> : <p>Még nincs rögzített kiadás.</p>)}
                  </section>
                )}

                <p className="sh-disclaimer"><Icon name="info" className="icon icon--sm" />Az útiterv tájékoztató jellegű: az árak becslések, a nyitvatartást és a foglalásokat indulás előtt érdemes ellenőrizni.</p>
              </div>
            </div>
          </>
        )}
      </main>

      {ready && (
        <div className="sh-mobilebar">
          <button type="button" className="btn btn--ai btn--block" onClick={aiAction}><Icon name="sparkle" />Saját útiterv AI-val</button>
          <button type="button" className="btn btn--ghost btn--block" onClick={copyAction}><Icon name="copy" />Másolat a fiókomba</button>
        </div>
      )}
    </div>
  );
}
