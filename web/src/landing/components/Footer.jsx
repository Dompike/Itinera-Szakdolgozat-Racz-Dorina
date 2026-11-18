import React from 'react';
import { Brand } from './Primitives.jsx';
import { NAV_LINKS } from '../data/content.js';

export default function Footer({ onAuth }) {
  return (
    <footer className="site-footer">
      <div className="wrap site-footer__inner">
        <div className="site-footer__brand">
          <Brand />
          <p>Your journey, thoughtfully planned.</p>
        </div>
        <nav className="site-footer__links" aria-label="Lábléc navigáció">
          {NAV_LINKS.map((l) => (
            <a key={l.href} href={l.href}>{l.label}</a>
          ))}
          <button type="button" className="site-footer__btn" onClick={() => onAuth('login')}>Bejelentkezés</button>
          <button type="button" className="site-footer__btn" onClick={() => onAuth('register')}>Regisztráció</button>
        </nav>
      </div>
      <div className="wrap site-footer__legal">
        <p>© 2026 Itinera · Budapest</p>
      </div>
    </footer>
  );
}
