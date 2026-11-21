import React from 'react';
import { Doodle } from '../landing/components/Primitives.jsx';

const COPY = {
  error: { doodle: 'map', title: 'Az útiterv most nem tölthető be', text: 'Próbáld újra az oldal frissítésével.' },
  notfound: { doodle: 'map', title: 'Ez az útiterv nem található', text: 'A hivatkozás hibás, vagy a tulajdonos már megszüntette a megosztást. Kérj tőle új linket.' },
  expired: { doodle: 'suitcase', title: 'A megosztás lejárt', text: 'A tulajdonos időkorlátot állított be a linkre. Kérj tőle egy frisset.' },
  private: { doodle: 'compass', title: 'Ez az útiterv privát', text: 'Csak a tulajdonos látja. Ha te vagy az, jelentkezz be.' },
};

/** Hibaállapotok a megosztott oldalon: nem található / lejárt / privát. A hibás link se legyen zsákutca. */
export function SharedStateScreen({ status, onAuth, onHome }) {
  const c = COPY[status] || COPY.notfound;
  return (
    <div className="sh-state" role="status">
      <Doodle name={c.doodle} className="sh-state__doodle" />
      <h1 className="sh-state__title">{c.title}</h1>
      <p>{c.text}</p>
      <div className="button-row sh-state__actions">
        <button type="button" className="btn btn--ai" onClick={() => onAuth?.('register', { generate: true })}>Készíts saját útitervet AI-val</button>
        {status === 'private' && <button type="button" className="btn btn--ghost" onClick={() => onAuth?.('login')}>Bejelentkezés</button>}
        <button type="button" className="btn btn--ghost" onClick={onHome}>Az Itinera kezdőlapja</button>
      </div>
    </div>
  );
}

/** Töltés közbeni vázlat, hogy az oldal ne ugráljon. */
export function SharedSkeleton() {
  return (
    <div className="sh-skel" role="status" aria-label="Útiterv betöltése">
      <div className="skeleton sh-skel__hero" />
      <div className="skeleton" /><div className="skeleton" /><div className="skeleton" />
    </div>
  );
}
