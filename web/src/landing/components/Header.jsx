import React from 'react';
import { Brand, Icon } from './Primitives.jsx';
import { NAV_LINKS } from '../data/content.js';

function ThemeToggle({ theme, onToggle, className = '' }) {
  const dark = theme === 'dark';
  return (
    <button
      type="button"
      className={`icon-btn has-tip ${className}`.trim()}
      onClick={onToggle}
      aria-label={dark ? 'Világos mód bekapcsolása' : 'Sötét mód bekapcsolása'}
      data-tip="Megjelenés váltása"
    >
      <Icon name={dark ? 'sun' : 'moon'} />
    </button>
  );
}

export default function Header({ theme, onToggleTheme, onAuth }) {
  return (
    <header className="site-header">
      <div className="wrap site-header__bar">
        <a href="#top" className="site-header__brand" aria-label="Itinera – ugrás az oldal tetejére">
          <Brand />
        </a>

        <nav className="site-nav" aria-label="Fő navigáció">
          {NAV_LINKS.map((l) => (
            <a key={l.href} href={l.href}>{l.label}</a>
          ))}
        </nav>

        <div className="site-header__actions">
          <ThemeToggle theme={theme} onToggle={onToggleTheme} className="hide-sm" />
          <button type="button" className="btn btn--ghost btn--sm hide-sm" onClick={() => onAuth('login')}>
            Bejelentkezés
          </button>
          <button type="button" className="btn btn--primary btn--sm" onClick={() => onAuth('register')}>
            Regisztráció
          </button>
        </div>
      </div>
    </header>
  );
}
