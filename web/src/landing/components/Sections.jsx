import React, { useState } from 'react';
import { Doodle, Icon, Media, Postmark, SectionHead } from './Primitives.jsx';
import {
  CATEGORIES, DESTINATIONS, FAQ, FEATURES, PREVIEW_TRIP, SAMPLE_PROMPTS, STEPS, TRAVEL_STYLES,
} from '../data/content.js';
import { formatEuro } from '../lib/demo.js';

/* ---------- Hogyan működik ---------- */
export function HowItWorks() {
  return (
    <section className="section section--band" id="hogyan" aria-labelledby="how-title">
      <div className="wrap">
        <SectionHead
          eyebrow="Hogyan működik"
          title="Három lépés a leírástól az útitervig"
          sub="Nem kell űrlapokat töltened: mondd el, mit szeretnél, és szerkeszd tovább, amit az AI javasolt."
          id="how-title"
        />
        <ol className="steps">
          {STEPS.map((s, i) => (
            <li className="step" key={s.title}>
              <span className="step__num" aria-hidden="true">{i + 1}</span>
              <Doodle name={s.doodle} className="step__doodle" />
              <h3 className="step__title"><Icon name={s.icon} className="icon icon--lg" />{s.title}</h3>
              <p>{s.text}</p>
            </li>
          ))}
        </ol>
      </div>
    </section>
  );
}

/* ---------- Funkciók ---------- */
export function Features() {
  return (
    <section className="section" id="funkciok" aria-labelledby="feat-title">
      <div className="wrap">
        <SectionHead
          eyebrow="Funkciók"
          title="Minden, ami egy utazás megtervezéséhez kell"
          sub="Az AI csak a kezdet: utána ugyanitt rendezed a programokat, a foglalásokat és a költségeket."
          id="feat-title"
        />
        <div className="bento">
          <article className="feature feature--ai">
            <span className="tape tape--center tape--sky" aria-hidden="true" />
            <Doodle name="balloon" className="feature__balloon" />
            <p className="eyebrow eyebrow--ai"><Icon name="sparkle" className="icon icon--sm" />Fő funkció</p>
            <h3 className="feature__title">AI útitervgenerátor</h3>
            <p className="feature__text">
              Egy-két mondatból napi bontású terv lesz: időpontokkal, helyszínekkel és költségbecsléssel. Megadhatod az
              utazási stílust, az érdeklődési köreidet és a tempót is.
            </p>
            <ul className="feature__styles" aria-label="Utazási stílusok">
              {TRAVEL_STYLES.map((s) => (
                <li key={s.label}><Icon name={s.icon} className="icon icon--sm" />{s.label}</li>
              ))}
            </ul>
            <blockquote className="feature__quote">
              <p>„Ötnapos római utazás két főre, közepes költségkerettel. Szeretjük a történelmet és a kevésbé turistás helyeket.”</p>
              <footer className="hand-note">így kezdődik egy terv</footer>
            </blockquote>
            <a href="#demo" className="btn btn--ai"><Icon name="sparkle" />Próbáld ki a bemutatót</a>
            <div className="feature__scene" aria-hidden="true">
              <Doodle name="route" className="feature__scene-route" />
              <Doodle name="sun" className="feature__scene-sun" />
              <Doodle name="mountains" className="feature__scene-mountains" />
            </div>
          </article>

          {FEATURES.map((f) => (
            <article className={`feature feature--tone-${f.tone}`} key={f.title}>
              <Doodle name={f.doodle} className="feature__doodle" />
              <span className="feature__icon"><Icon name={f.icon} /></span>
              <h3 className="feature__title feature__title--sm">{f.title}</h3>
              <p className="feature__text">{f.text}</p>
            </article>
          ))}
        </div>
      </div>
    </section>
  );
}

/* ---------- Betekintés az alkalmazásba ---------- */
const PREVIEW_TABS = [
  { id: 'plan', label: 'Napi útiterv', icon: 'calendar' },
  { id: 'budget', label: 'Költségvetés', icon: 'wallet' },
  { id: 'packing', label: 'Csomaglista', icon: 'checklist' },
];

export function AppPreview({ onAuth }) {
  const [tab, setTab] = useState('plan');
  const trip = PREVIEW_TRIP;
  const spent = trip.expenses.reduce((s, e) => s + e.amount, 0);
  const pct = Math.round((spent / trip.budget) * 100);
  const done = trip.packing.filter((p) => p.done).length;

  const onKey = (e) => {
    const i = PREVIEW_TABS.findIndex((t) => t.id === tab);
    let next = null;
    if (e.key === 'ArrowRight') next = (i + 1) % PREVIEW_TABS.length;
    if (e.key === 'ArrowLeft') next = (i - 1 + PREVIEW_TABS.length) % PREVIEW_TABS.length;
    if (next !== null) {
      e.preventDefault();
      setTab(PREVIEW_TABS[next].id);
      document.getElementById(`ptab-${PREVIEW_TABS[next].id}`)?.focus();
    }
  };

  return (
    <section className="section section--band" aria-labelledby="peek-title">
      <div className="wrap peek">
        <div className="peek__copy">
          <SectionHead
            eyebrow="Betekintés"
            title="Egy hely az egész utazásnak"
            sub="Így néz ki egy elkészült utazás a fiókodban. A példa a Róma-minta adataiból készült."
            id="peek-title"
          />
          <ul className="peek__list">
            <li><Icon name="check" />A programokat napokra bontva, időrendben látod.</li>
            <li><Icon name="check" />A kiadások kategóriánként összeadódnak, és a keretedhez mérődnek.</li>
            <li><Icon name="check" />A csomaglistát pipálgathatod, mielőtt elindulsz.</li>
          </ul>
          <button type="button" className="btn btn--primary btn--lg" onClick={() => onAuth('register')}>
            Kipróbálom a fiókomban
          </button>
        </div>

        <div className="peek__frame card">
          <span className="tape tape--left" aria-hidden="true" />
          <header className="peek__head">
            <div>
              <p className="peek__trip">{trip.name}</p>
              <p className="peek__dates"><Icon name="calendar" className="icon icon--sm" />{trip.dates}</p>
            </div>
            <span className="status status--upcoming">Közelgő</span>
          </header>

          <div className="ptabs" role="tablist" aria-label="Az utazás részei" onKeyDown={onKey}>
            {PREVIEW_TABS.map((t) => (
              <button
                key={t.id}
                id={`ptab-${t.id}`}
                type="button"
                role="tab"
                aria-selected={tab === t.id}
                aria-controls={`ppanel-${t.id}`}
                tabIndex={tab === t.id ? 0 : -1}
                className={`ptab ${tab === t.id ? 'is-active' : ''}`.trim()}
                onClick={() => setTab(t.id)}
              >
                <Icon name={t.icon} className="icon icon--sm" />{t.label}
              </button>
            ))}
          </div>

          <div className="peek__panel" role="tabpanel" id={`ppanel-${tab}`} aria-labelledby={`ptab-${tab}`} tabIndex={0}>
            {tab === 'plan' && (
              <>
                <h3 className="demo__day-title">{trip.day.title}</h3>
                <ol className="tl">
                  {trip.day.items.map((it) => {
                    const cat = CATEGORIES[it.cat];
                    return (
                      <li className="tl__item" key={it.t}>
                        <span className="tl__time">{it.t}</span>
                        <span className={`tl__icon tl__icon--${it.cat}`}><Icon name={cat.icon} /><span className="visually-hidden">{cat.label}</span></span>
                        <span className="tl__body"><strong>{it.title}</strong><span>{it.place}</span></span>
                        {it.cost ? <span className="tl__cost">{it.cost} €</span> : null}
                      </li>
                    );
                  })}
                </ol>
              </>
            )}

            {tab === 'budget' && (
              <div className="budget">
                <div className="budget__top">
                  <div>
                    <p className="budget__label">Eddig kiadva</p>
                    <p className="budget__value">{formatEuro(spent)}</p>
                  </div>
                  <div className="budget__right">
                    <p className="budget__label">Keret</p>
                    <p className="budget__value budget__value--sm">{formatEuro(trip.budget)}</p>
                  </div>
                </div>
                <div className="bar bar--lg" role="img" aria-label={`A keret ${pct}%-át használtad el`}>
                  <div className="bar__fill" style={{ width: `${pct}%` }} />
                </div>
                <p className="budget__remaining"><strong>{formatEuro(trip.budget - spent)}</strong> maradt a keretből</p>
                <ul className="budget__rows">
                  {trip.expenses.map((e) => (
                    <li key={e.label}>
                      <span><Icon name={e.icon} className="icon icon--sm" />{e.label}</span>
                      <strong>{formatEuro(e.amount)}</strong>
                    </li>
                  ))}
                </ul>
              </div>
            )}

            {tab === 'packing' && (
              <div className="pack">
                <div className="pack__top">
                  <strong>{done} / {trip.packing.length} becsomagolva</strong>
                </div>
                <div className="bar" role="img" aria-label={`${done} tétel a ${trip.packing.length}-ből becsomagolva`}>
                  <div className="bar__fill" style={{ width: `${(done / trip.packing.length) * 100}%` }} />
                </div>
                <ul className="pack__list">
                  {trip.packing.map((p) => (
                    <li key={p.label} className={p.done ? 'is-done' : ''}>
                      <span className="check__box pack__box" aria-hidden="true" data-on={p.done}>
                        <Icon name="check" />
                      </span>
                      <span>{p.label}</span>
                      <span className="visually-hidden">{p.done ? '(kész)' : '(még hátra van)'}</span>
                    </li>
                  ))}
                </ul>
              </div>
            )}
          </div>
        </div>
      </div>
    </section>
  );
}

/* ---------- Úti célok ---------- */
export function Destinations({ onPlan }) {
  const keys = ['rome', 'paris', 'barcelona', 'lisbon', 'alps', 'santorini'];
  return (
    <section className="section" id="uticelok" aria-labelledby="dest-title">
      <div className="wrap">
        <header className="section-head">
          <div>
            <p className="eyebrow">Inspiráció</p>
            <h2 className="section-title section-title--xl" id="dest-title">Hová indulnál legközelebb?</h2>
            <p className="section-sub section-sub--lg">Válassz egy úti célt, és az AI azonnal mutat belőle egy ízelítőt.</p>
          </div>
          <p className="hand-note section-head__note" aria-hidden="true">
            ezekre van minta!
            <Doodle name="arrow" className="doodle--arrow" />
          </p>
        </header>

        <div className="inspo-grid">
          {keys.map((key) => {
            const d = DESTINATIONS[key];
            const sample = SAMPLE_PROMPTS.find((s) => s.key === key);
            return (
              <article className="inspo-card" key={key}>
                <div className="postage inspo-card__stamp">
                  <Media imgId={d.img} label={d.name} alt={d.alt} className="inspo-card__media" w={700} />
                  <span className="inspo-card__value">~{d.daily} €/fő/nap</span>
                </div>
                <div className="inspo-card__body">
                  <div className="inspo-card__head">
                    <div>
                      <h3 className="inspo-card__title">{d.name}</h3>
                      <p className="inspo-card__country">{d.country}</p>
                    </div>
                  </div>
                  <p className="inspo-card__tagline">{d.tagline}</p>
                  <div className="inspo-card__meta">
                    <span className="chip chip--outline"><Icon name="calendar" />{d.season}</span>
                  </div>
                  <div className="inspo-card__actions">
                    <button
                      type="button"
                      className="btn btn--ai btn--sm"
                      onClick={() => onPlan(sample ? sample.prompt : `Tervezz nekem egy ${d.days}-napos utazást ide: ${d.name}, két főre.`)}
                      aria-label={`Útiterv AI-val: ${d.name}`}
                    >
                      <Icon name="sparkle" className="icon icon--sm" />Útiterv AI-val
                    </button>
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      </div>
    </section>
  );
}

/* ---------- GYIK ---------- */
export function Faq() {
  return (
    <section className="section section--band" id="gyik" aria-labelledby="faq-title">
      <div className="wrap faq">
        <div>
          <SectionHead eyebrow="GYIK" title="Gyakori kérdések" sub="Röviden a legfontosabbakról." id="faq-title" />
          <Doodle name="compass" className="faq__doodle" />
        </div>
        <div className="faq__list">
          {FAQ.map((item, i) => (
            <details className="faq__item" key={item.q} open={i === 0}>
              <summary>
                <span>{item.q}</span>
                <Icon name="chevron-down" />
              </summary>
              <p>{item.a}</p>
            </details>
          ))}
        </div>
      </div>
    </section>
  );
}

/* ---------- Záró felhívás ---------- */
export function FinalCta({ onAuth }) {
  return (
    <section className="section section--cta" aria-labelledby="cta-title">
      <div className="wrap">
        <div className="cta-band">
          <div className="cta-band__doodles" aria-hidden="true">
            <Doodle name="balloon" className="cta-band__balloon" />
            <Doodle name="sun" className="cta-band__sun" />
            <Doodle name="route" className="cta-band__route" />
          </div>
          <Postmark top="Itinera" main="2026" bottom="Budapest" className="postmark--light cta-band__postmark" />
          <div className="cta-band__text">
            <p className="eyebrow eyebrow--on-dark"><Icon name="sparkle" className="icon icon--sm" />Indulhat a tervezés?</p>
            <h2 className="cta-band__title" id="cta-title">Your journey, <em>thoughtfully</em> planned.</h2>
            <p className="cta-band__lead">
              Hozz létre egy fiókot, és az első útitervedet még ma összeállítjuk. Ha már van fiókod, folytasd ott, ahol abbahagytad.
            </p>
            <div className="button-row">
              <button type="button" className="btn btn--ai btn--lg" onClick={() => onAuth('register')}>Fiók létrehozása</button>
              <button type="button" className="btn btn--light btn--lg" onClick={() => onAuth('login')}>Bejelentkezés</button>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
