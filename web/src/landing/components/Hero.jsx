import React from 'react';
import AiDemo from './AiDemo.jsx';
import { Doodle, Icon } from './Primitives.jsx';

export default function Hero({ demoRequest, onAuth }) {
  return (
    <section className="hero section" aria-labelledby="hero-title">
      <div className="wrap hero__grid">
        <div className="hero__text">
          <div className="hero__doodles" aria-hidden="true">
            <Doodle name="sun" className="hero__sun" />
            <Doodle name="route" className="hero__route" />
            <Doodle name="plane" className="hero__plane" />
            <Doodle name="cloud" className="hero__cloud" />
          </div>

          <p className="eyebrow eyebrow--ai"><Icon name="sparkle" className="icon icon--sm" />AI-támogatott utazástervező</p>
          <h1 className="display hero__title" id="hero-title">
            Mondd el, hová vágysz. Az Itinera <span className="hl">megtervezi</span> az utat.
          </h1>
          <p className="lead">
            Úti célok, napi programok, költségek és foglalások egy helyen. Írd le saját szavaiddal, milyen utazásra
            vágysz, és percek alatt kapsz egy szerkeszthető, napi bontású útitervet.
          </p>

          <div className="button-row hero__cta">
            <button type="button" className="btn btn--primary btn--lg" onClick={() => onAuth('register')}>
              Fiók létrehozása
            </button>
            <a href="#demo" className="btn btn--ghost btn--lg"><Icon name="sparkle" />Próbáld ki most</a>
          </div>

          <ul className="hero__points">
            <li><Icon name="check" className="icon icon--sm" />Napi bontású útiterv</li>
            <li><Icon name="check" className="icon icon--sm" />Költségbecslés</li>
            <li><Icon name="check" className="icon icon--sm" />Szabadon szerkeszthető</li>
          </ul>
        </div>

        <div className="hero__demo">
          <p className="hand-note hero__note" aria-hidden="true">
            próbáld ki, fiók nélkül is!
            <Doodle name="arrow" className="doodle--arrow" />
          </p>
          <AiDemo request={demoRequest} onAuth={onAuth} />
        </div>
      </div>
    </section>
  );
}
