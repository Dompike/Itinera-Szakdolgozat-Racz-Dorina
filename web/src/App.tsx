import { useEffect, useMemo, useState } from 'react';

type View = 'dashboard' | 'trips' | 'generate' | 'budget' | 'map' | 'favorites' | 'profile';

const navigation: { view: View; label: string; icon: IconName; tag?: string }[] = [
  { view: 'dashboard', label: 'Áttekintés', icon: 'compass' },
  { view: 'trips', label: 'Utazásaim', icon: 'suitcase' },
  { view: 'generate', label: 'Útiterv generálása', icon: 'sparkle', tag: 'AI' },
  { view: 'budget', label: 'Költségvetés', icon: 'wallet' },
  { view: 'map', label: 'Térkép', icon: 'map' },
  { view: 'favorites', label: 'Kedvencek', icon: 'heart' },
];

type IconName = 'compass' | 'suitcase' | 'sparkle' | 'wallet' | 'map' | 'heart' | 'sliders' | 'logout' | 'plus' | 'moon' | 'sun' | 'menu' | 'x' | 'chevron-down' | 'user' | 'users' | 'calendar' | 'clock' | 'chart' | 'plane' | 'pin' | 'check' | 'arrow-right' | 'ticket';

function Icon({ name, className = 'icon' }: { name: IconName; className?: string }) {
  return <svg className={className} aria-hidden="true"><use href={`#i-${name}`} /></svg>;
}

function Doodle({ name, className = 'doodle' }: { name: 'route' | 'plane' | 'sun' | 'cloud' | 'suitcase' | 'coins' | 'ticket' | 'mountains' | 'balloon' | 'arrow'; className?: string }) {
  return <svg className={className} aria-hidden="true"><use href={`#d-${name}`} /></svg>;
}

function hashString(str: string): number {
  let hash = 2166136261;
  for (let i = 0; i < str.length; i++) {
    hash ^= str.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  return hash >>> 0;
}

function mulberry32(seed: number): () => number {
  let state = seed >>> 0;
  return () => {
    state |= 0;
    state = (state + 0x6D2B79F5) | 0;
    let value = state;
    value = Math.imul(value ^ (value >>> 15), 1 | value);
    value = (value + Math.imul(value ^ (value >>> 7), 61 | value)) ^ value;
    return ((value ^ (value >>> 14)) >>> 0) / 4294967296;
  };
}

function InkStamp({ top, main, bottom, className = '', seed = '' }: { top: string; main: string; bottom?: string; className?: string; seed?: string }) {
  const rnd = mulberry32(hashString(`${seed}|${top}|${main}|${bottom ?? ''}`));
  const C = 60;
  const wave = (amps: number[]) => {
    const parts = amps.map((amplitude, index) => ({ amplitude, frequency: index + 2, phase: rnd() * Math.PI * 2 }));
    return (t: number) => parts.reduce((sum, part) => sum + part.amplitude * Math.sin(part.frequency * t + part.phase), 0);
  };
  const outline = (radius: number, t: number) => [C + radius * Math.cos(t), C + radius * Math.sin(t)];
  const loop = (radiusAt: (t: number) => number, reverse = false) => {
    const points: string[] = [];
    for (let i = 0; i < 160; i++) {
      const t = ((reverse ? 160 - i : i) / 160) * Math.PI * 2;
      points.push(outline(radiusAt(t), t).map((value) => value.toFixed(2)).join(' '));
    }
    return `M${points.join('L')}Z`;
  };
  const shape = wave([1.3, 0.8, 0.45]);
  const thickness = wave([0.55, 0.35]);
  const ring = loop((t) => 56.5 + shape(t)) + loop((t) => 51.8 + shape(t) - thickness(t), true);
  const dashed = loop((t) => 46 + shape(t) * 0.8);
  const idSeed = `${top}-${main}-${bottom ?? ''}-${seed}`;
  const id = `ink-stamp-${Array.from(idSeed).reduce((hash, character) => ((hash * 31) + character.charCodeAt(0)) >>> 0, 0)}`;
  const topLabel = top.toLocaleUpperCase('hu');
  const bottomLabel = bottom ? bottom.toLocaleUpperCase('hu') : '';
  const topFontSize = Math.min(11, 92 / (topLabel.length * 0.86)).toFixed(2);
  const bottomFontSize = Math.min(11, 92 / (bottomLabel.length * 0.86)).toFixed(2);
  const mainSize = main.length <= 1 ? 40 : Math.min(28, 70 / (main.length * 0.62));
  const angle = rnd() * 360;
  const specks: React.ReactNode[] = [];
  for (let i = 0; i < 64; i++) {
    const t = rnd() * Math.PI * 2;
    const r = Math.sqrt(rnd()) * 58;
    specks.push(<circle key={`c${i}`} cx={(C + r * Math.cos(t)).toFixed(2)} cy={(C + r * Math.sin(t)).toFixed(2)} r={(0.3 + rnd() * rnd() * 1.3).toFixed(2)} fill="#000" />);
  }
  for (let i = 0; i < 4; i++) {
    const t = rnd() * Math.PI * 2;
    const r = 30 + rnd() * 26;
    const cx = C + r * Math.cos(t);
    const cy = C + r * Math.sin(t);
    specks.push(<ellipse key={`e${i}`} cx={cx.toFixed(2)} cy={cy.toFixed(2)} rx={(2 + rnd() * 3).toFixed(2)} ry="0.45" fill="#000" transform={`rotate(${(rnd() * 180).toFixed(0)} ${cx.toFixed(2)} ${cy.toFixed(2)})`} />);
  }

  const marks = () => (
    <>
      <path className="inkstamp__ring" d={ring} fillRule="evenodd" />
      <path className="inkstamp__dash" d={dashed} />
    </>
  );

  return (
    <span className={`inkstamp ${className}`.trim()} aria-hidden="true">
      <svg viewBox="0 0 120 120" focusable="false">
        <defs>
          <path id={`${id}-top`} d="M27.5 60A32.5 32.5 0 0 1 92.5 60" fill="none" />
          <path id={`${id}-bottom`} d="M19.5 60A40.5 40.5 0 0 0 100.5 60" fill="none" />
          <linearGradient id={`${id}-press`} gradientTransform={`rotate(${angle.toFixed(0)} .5 .5)`}>
            <stop offset="0" stopColor="#fff" />
            <stop offset=".55" stopColor="#fff" />
            <stop offset="1" stopColor="#a6a6a6" />
          </linearGradient>
          <mask id={`${id}-wear`} maskUnits="userSpaceOnUse" x="-10" y="-10" width="140" height="140">
            <rect x="-10" y="-10" width="140" height="140" fill={`url(#${id}-press)`} />
            {specks}
          </mask>
        </defs>
        <g className="inkstamp__halo">{marks()}</g>
        <g mask={`url(#${id}-wear)`}>{marks()}</g>
        {topLabel && (
          <text className="inkstamp__label" fontSize={topFontSize} letterSpacing=".16em">
            <textPath href={`#${id}-top`} startOffset="50%" textAnchor="middle">{topLabel}</textPath>
          </text>
        )}
        {bottomLabel && (
          <text className="inkstamp__label" fontSize={bottomFontSize} letterSpacing=".16em">
            <textPath href={`#${id}-bottom`} startOffset="50%" textAnchor="middle">{bottomLabel}</textPath>
          </text>
        )}
        <text className="inkstamp__main" x={C} y={C + mainSize * 0.36} fontSize={mainSize.toFixed(2)} textAnchor="middle">{main}</text>
      </svg>
    </span>
  );
}

function MockupSprite() {
  return (
    <svg className="sprite" aria-hidden="true" focusable="false">
      <defs>
        <symbol id="i-compass" viewBox="0 0 24 24"><circle cx="12" cy="12" r="9.5"/><path d="m15.8 8.2-2.1 5.5-5.5 2.1 2.1-5.5z"/></symbol>
        <symbol id="i-suitcase" viewBox="0 0 24 24"><rect x="3" y="7" width="18" height="13" rx="2.5"/><path d="M8.5 7V5.5A2 2 0 0 1 10.5 3.5h3a2 2 0 0 1 2 2V7M3 12.5h18M9 12.5v2M15 12.5v2"/></symbol>
        <symbol id="i-sparkle" viewBox="0 0 24 24"><path d="M11 3.5 12.9 9l5.6 2-5.6 2L11 18.5 9.1 13l-5.6-2 5.6-2z"/><path d="M18.5 15.5l.7 1.8 1.8.7-1.8.7-.7 1.8-.7-1.8-1.8-.7 1.8-.7z"/></symbol>
        <symbol id="i-wallet" viewBox="0 0 24 24"><path d="M19 7.5V6a2 2 0 0 0-2-2H5.5a2.5 2.5 0 0 0 0 5H19a2 2 0 0 1 2 2v2.5"/><path d="M3 6.5V18a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-2.5"/><path d="M21 13.5h-4a1.5 1.5 0 0 0 0 3h4z"/></symbol>
        <symbol id="i-map" viewBox="0 0 24 24"><path d="M3 6.5 9 4l6 2.5L21 4v13.5L15 20l-6-2.5L3 20z"/><path d="M9 4v13.5M15 6.5V20"/></symbol>
        <symbol id="i-heart" viewBox="0 0 24 24"><path d="M20.4 5.6a5 5 0 0 0-7.1 0L12 6.9l-1.3-1.3a5 5 0 0 0-7.1 7.1L12 21l8.4-8.3a5 5 0 0 0 0-7.1z"/></symbol>
        <symbol id="i-user" viewBox="0 0 24 24"><circle cx="12" cy="8" r="4"/><path d="M4.5 20.5a7.5 7.5 0 0 1 15 0"/></symbol>
        <symbol id="i-users" viewBox="0 0 24 24"><circle cx="9" cy="8" r="3.5"/><path d="M2.5 20a6.5 6.5 0 0 1 13 0"/><path d="M16 4.6a3.5 3.5 0 0 1 0 6.8M18.5 14.2A6.5 6.5 0 0 1 21.5 20"/></symbol>
        <symbol id="i-sliders" viewBox="0 0 24 24"><path d="M4 20v-6M4 10V4M12 20v-8M12 8V4M20 20v-4M20 12V4M2 14h4M10 8h4M18 16h4"/></symbol>
        <symbol id="i-plus" viewBox="0 0 24 24"><path d="M12 5v14M5 12h14"/></symbol>
        <symbol id="i-chevron-down" viewBox="0 0 24 24"><path d="m6 9 6 6 6-6"/></symbol>
        <symbol id="i-calendar" viewBox="0 0 24 24"><rect x="3.5" y="4.5" width="17" height="16" rx="2.5"/><path d="M16 2.5v4M8 2.5v4M3.5 10h17"/></symbol>
        <symbol id="i-clock" viewBox="0 0 24 24"><circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/></symbol>
        <symbol id="i-pin" viewBox="0 0 24 24"><path d="M19.5 10c0 5.5-7.5 11.5-7.5 11.5S4.5 15.5 4.5 10a7.5 7.5 0 0 1 15 0z"/><circle cx="12" cy="10" r="2.7"/></symbol>
        <symbol id="i-plane" viewBox="0 0 24 24"><path d="M17.8 19.2 16 11l3.5-3.5C21 6 21.5 4 21 3c-1-.5-3 0-4.5 1.5L13 8 4.8 6.2c-.5-.1-.9.1-1.1.5l-.3.5c-.2.5-.1 1 .3 1.3L9 12l-2 3H4l-1 1 3 2 2 3 1-1v-3l3-2 3.5 5.3c.3.4.8.5 1.3.3l.5-.2c.4-.3.6-.7.5-1.2z"/></symbol>
        <symbol id="i-check" viewBox="0 0 24 24"><path d="M20 6 9 17l-5-5"/></symbol>
        <symbol id="i-x" viewBox="0 0 24 24"><path d="M18 6 6 18M6 6l12 12"/></symbol>
        <symbol id="i-logout" viewBox="0 0 24 24"><path d="M9 20.5H5.5a2 2 0 0 1-2-2v-13a2 2 0 0 1 2-2H9M16 17l5-5-5-5M21 12H9"/></symbol>
        <symbol id="i-sun" viewBox="0 0 24 24"><circle cx="12" cy="12" r="4"/><path d="M12 2.5v2M12 19.5v2M4.6 4.6 6 6M18 18l1.4 1.4M2.5 12h2M19.5 12h2M4.6 19.4 6 18M18 6l1.4-1.4"/></symbol>
        <symbol id="i-moon" viewBox="0 0 24 24"><path d="M20.5 13.5A8.5 8.5 0 1 1 10.5 3.5a6.6 6.6 0 0 0 10 10z"/></symbol>
        <symbol id="i-menu" viewBox="0 0 24 24"><path d="M3.5 6.5h17M3.5 12h17M3.5 17.5h17"/></symbol>
        <symbol id="i-arrow-right" viewBox="0 0 24 24"><path d="M5 12h14M13 6l6 6-6 6"/></symbol>
        <symbol id="i-chart" viewBox="0 0 24 24"><path d="M4 20V10M10 20V4M16 20v-7M22 20H2"/></symbol>
        <symbol id="i-ticket" viewBox="0 0 24 24"><path d="M2.5 9a3 3 0 0 1 0 6v2.5a2 2 0 0 0 2 2h15a2 2 0 0 0 2-2V15a3 3 0 0 1 0-6V6.5a2 2 0 0 0-2-2h-15a2 2 0 0 0-2 2z"/><path d="M14 4.5v2M14 17.5v2M14 10.5v3"/></symbol>
        <symbol id="d-plane" viewBox="0 0 64 64"><path d="M8 34c10-2 30-6.5 42-9.2 5-1.1 8.2 1.6 6.2 4-2 2.4-7 3.8-12.2 4.8L14.5 40.2C11 41 7.6 37.6 8 34z" style={{ fill: 'var(--dd-paper)' }}/><path d="M28 30.5 21.6 16c-.6-1.6 1.4-2.7 2.7-1.6L38.4 27M30.4 37.6 26.3 49.5c-.5 1.6 1.5 2.6 2.7 1.5l11.2-14.7M12.4 34.5 7.6 24.6c-.6-1.4 1-2.5 2.3-1.6l8.3 8M40.5 29.6h.2M45.6 28.5h.2"/></symbol>
        <symbol id="d-sun" viewBox="0 0 64 64"><circle cx="32" cy="32" r="11" style={{ fill: 'var(--dd-a)' }}/><path d="M32 7.5v6.2M32.4 50.6v6M7.6 32.4h6M50.2 31.8h6.2M14.8 15.2l4.2 4.4M45 45.2l4.4 4M49.4 14.6l-4.4 4.6M19.2 45.4l-4.6 4"/></symbol>
        <symbol id="d-cloud" viewBox="0 0 80 48"><path d="M18 40.5c-7.8.2-12.4-6-10.2-12 1.8-5 7-7.4 11.2-6.2.8-8.2 8.2-14.4 17.2-13.4 7 .8 12 6 13 12.2 3.2-3 9.2-3.6 13 .2 4 3.4 4.6 9.2 1.8 13-1.4 3.4-4.4 6-9.2 6.2z" style={{ fill: 'var(--dd-paper)' }}/></symbol>
        <symbol id="d-route" viewBox="0 0 120 60"><path d="M8 50.4c18-1.8 22.2-20.2 38.2-22s18.2 18.2 34 12c14.2-5.6 17.6-25.4 31-29.6" style={{ strokeDasharray: '4 7' }}/><circle cx="8" cy="50.4" r="3.4" style={{ fill: 'var(--dd-b)' }}/><path d="M107 5.4l8.4 8.2M115.6 5.6l-8.6 8"/></symbol>
        <symbol id="d-suitcase" viewBox="0 0 64 60"><path d="M8.4 20.2h47.4c2.2 0 4.2 2 4.2 4.2v25.8c0 2.2-2 4.2-4.2 4.2H8.4c-2.2 0-4.2-2-4.2-4.2V24.4c0-2.2 2-4.2 4.2-4.2z" style={{ fill: 'var(--dd-b)' }}/><path d="M24.2 20v-6c0-2.2 2-4.2 4.2-4.2h7.4c2.2 0 4.2 2 4.2 4.2v6M18.2 20.4v33.8M46 20.4v33.8"/><circle cx="32.2" cy="35.6" r="6.2" style={{ fill: 'var(--dd-a)' }}/><path d="M50 26.6l4 2.4-1.4 4.2"/></symbol>
        <symbol id="d-coins" viewBox="0 0 64 56"><path d="M11.8 34v8.4c0 3.4 8.2 6.2 18.2 6.2s18.2-2.8 18.2-6.2V34" style={{ fill: 'var(--dd-a)' }}/><path d="M11.8 25.6v8.4c0 3.4 8.2 6.2 18.2 6.2s18.2-2.8 18.2-6.2v-8.4" style={{ fill: 'var(--dd-a)' }}/><ellipse cx="30" cy="25.6" rx="18.2" ry="6.2" style={{ fill: 'var(--dd-a)' }}/><circle cx="50.4" cy="16.4" r="10" style={{ fill: 'var(--dd-b)' }}/><path d="M50.4 11.4v10M47.6 13.8h4.4a2 2 0 0 1 0 4h-4"/></symbol>
        <symbol id="d-ticket" viewBox="0 0 64 40"><path d="M4 8.2h56v8a4 4 0 0 0 0 8v8H4v-8a4 4 0 0 0 0-8z" style={{ fill: 'var(--dd-a)' }}/><path d="M44 9v22.4" style={{ strokeDasharray: '3 4' }}/><path d="M12 16.4h20M12 23.6h14"/></symbol>
        <symbol id="d-mountains" viewBox="0 0 96 64"><path d="M30.5 56 52.4 17.6l10.2 14.2 6.2-8.2L91 56z" style={{ fill: 'var(--dd-c)' }}/><path d="M4.5 58 28.2 21.4 50.6 58z" style={{ fill: 'var(--dd-paper)' }}/><path d="M21.8 31.4l6.4-10 6.2 9.6-3 2-3.2-2.2-3.2 2.2zM47 23.4l5.4-5.8 4.6 6.6-2.6 1.4-2.4-1.8z" style={{ fill: 'var(--dd-paper)' }}/><path d="M2 58.2h92"/></symbol>
        <symbol id="d-balloon" viewBox="0 0 64 80"><path d="M32 5.5C19.5 5.8 11 15.6 11.2 28c.2 12.2 10.8 20.4 15.8 27.6h10.2c5-7.2 15.8-15.6 15.6-27.8C52.6 15.4 44.6 5.2 32 5.5z" style={{ fill: 'var(--dd-a)' }}/><path d="M32 5.8c-5.8 6.4-8.2 15.6-8 24.4.2 8.8 2.6 17.4 4.6 25.4M32 5.8c6 6.2 8.4 15.8 8.1 24.6-.3 8.6-2.9 17-4.8 25.2" style={{ fill: 'var(--dd-b)' }}/><path d="M27.4 56l-1.2 8.2M36.8 56l1.2 8.2"/><path d="M25.6 64.2h12.8l-1.6 9.4h-9.8z" style={{ fill: 'var(--dd-b)' }}/></symbol>
        <symbol id="d-arrow" viewBox="0 0 80 48"><path d="M6 10.2c14.2 1.8 22.4 10 20.2 18.2-1.8 7-12.2 6.2-10-1 2.2-8 16.2-10 26.2-4 8 4.8 14.2 12 28 14.2"/><path d="M61.4 30.4l10.8 7-11.2 4.2"/></symbol>
      </defs>
    </svg>
  );
}

function readView(): View {
  const value = window.location.hash.replace(/^#\/?/, '') as View;
  return navigation.some((item) => item.view === value) || value === 'profile' ? value : 'dashboard';
}

export default function App() {
  const [view, setView] = useState<View>(readView);
  const [mobileOpen, setMobileOpen] = useState(false);
  const [profileMenuOpen, setProfileMenuOpen] = useState(false);
  const [darkMode, setDarkMode] = useState(() => localStorage.getItem('itinera:theme') === 'dark');

  useEffect(() => {
    const handleHashChange = () => { setView(readView()); setMobileOpen(false); setProfileMenuOpen(false); };
    window.addEventListener('hashchange', handleHashChange);
    return () => window.removeEventListener('hashchange', handleHashChange);
  }, []);

  useEffect(() => {
    document.documentElement.dataset.theme = darkMode ? 'dark' : 'light';
    localStorage.setItem('itinera:theme', darkMode ? 'dark' : 'light');
  }, [darkMode]);

  const title = useMemo(() => [...navigation, { view: 'profile' as View, label: 'Profil és beállítások' }].find((item) => item.view === view)?.label, [view]);

  return (
    <div className={`app${mobileOpen ? ' sidebar-open' : ''}`}>
      <MockupSprite />
      <aside className="sidebar" aria-label="Oldalsáv">
        <div className="sidebar__head">
          <a href="#/dashboard" className="brand brand--sidebar">
            <svg className="brand__mark" viewBox="0 0 32 32" aria-hidden="true"><rect width="32" height="32" rx="9" className="brand__mark-bg" /><path d="M9.5 22.5c0-4.2 13-2.8 13-8.2 0-3.6-4.6-4.6-6.5-4.8" className="brand__mark-route" /><circle cx="9.5" cy="22.5" r="2.4" className="brand__mark-dot" /><path d="M19 6.5a3 3 0 0 1 3 3c0 2.2-3 4.8-3 4.8s-3-2.6-3-4.8a3 3 0 0 1 3-3z" className="brand__mark-pin" /></svg>
            <span><span className="brand__name">Itinera</span><span className="brand__slogan">Your journey, thoughtfully planned.</span></span>
          </a>
          <button type="button" className="icon-btn sidebar__close" onClick={() => setMobileOpen(false)} aria-label="Menü bezárása"><Icon name="x" /></button>
        </div>
        <nav className="sidebar__nav" aria-label="Fő navigáció">
          {navigation.map((item) => <a key={item.view} href={`#/${item.view}`} className={`nav-link${view === item.view ? ' is-active' : ''}`}><Icon name={item.icon} /><span>{item.label}</span>{item.view === 'trips' && <span className="nav-link__badge">3</span>}{item.tag && <span className="nav-link__tag">{item.tag}</span>}</a>)}
        </nav>
        <div className="sidebar__upcoming">
          <p className="sidebar__label">Közelgő utak</p>
          <ul className="mini-trips">
            <li><a className="mini-trip" href="#/trips/trip-prague"><span className="mini-trip__thumb" style={{ backgroundImage: 'url("https://images.unsplash.com/photo-1519677100203-a0e668c92439?auto=format&fit=crop&w=200&q=80")', backgroundSize: 'cover', backgroundPosition: 'center' }} /><span className="mini-trip__text"><span className="mini-trip__name">Prágai hosszú hétvége</span><span className="mini-trip__meta">Most zajlik · 2. nap / 4</span></span></a></li>
            <li><a className="mini-trip" href="#/trips/trip-rome"><span className="mini-trip__thumb" style={{ backgroundImage: 'url("https://images.unsplash.com/photo-1552832230-c0197dd311b5?auto=format&fit=crop&w=200&q=80")', backgroundSize: 'cover', backgroundPosition: 'center' }} /><span className="mini-trip__text"><span className="mini-trip__name">Tavaszi Róma kettesben</span><span className="mini-trip__meta">145 nap múlva</span></span></a></li>
            <li><a className="mini-trip" href="#/trips/trip-paris"><span className="mini-trip__thumb" style={{ backgroundImage: 'url("https://images.unsplash.com/photo-1502602898657-3e91760cbb34?auto=format&fit=crop&w=200&q=80")', backgroundSize: 'cover', backgroundPosition: 'center' }} /><span className="mini-trip__text"><span className="mini-trip__name">Évfordulós hétvége Párizsban</span><span className="mini-trip__meta">199 nap múlva</span></span></a></li>
          </ul>
        </div>
        <div className="sidebar__art" aria-hidden="true">
          <Doodle name="mountains" className="doodle sidebar__art-mountains" />
          <Doodle name="sun" className="doodle sidebar__art-sun" />
          <Doodle name="cloud" className="doodle sidebar__art-cloud" />
          <Doodle name="balloon" className="doodle sidebar__art-balloon" />
          <p className="sidebar__art-note">jó utat!</p>
        </div>
        <div className="sidebar__foot">
          <a href="#/profile" className={`nav-link${view === 'profile' ? ' is-active' : ''}`}><Icon name="sliders" /><span>Profil és beállítások</span></a>
          <button type="button" className="nav-link nav-link--button" onClick={() => { window.location.hash = '#/dashboard'; }}><Icon name="logout" /><span>Kijelentkezés</span></button>
        </div>
      </aside>
      <button type="button" className="sidebar-backdrop" aria-label="Menü bezárása" onClick={() => setMobileOpen(false)} />
      <div className="main">
        <header className="topbar">
          <button type="button" className="icon-btn topbar__menu" onClick={() => setMobileOpen(true)} aria-label="Menü megnyitása"><Icon name="menu" /></button>
          <nav className="breadcrumb" aria-label="Útvonal"><strong className="breadcrumb__current">{title}</strong></nav>
          <div className="topbar__actions">
            <button type="button" className="btn btn--primary btn--sm topbar__new" onClick={() => window.location.hash = '#/trips'}><Icon name="plus" className="icon icon--sm" /><span>Új utazás</span></button>
            <button type="button" className="icon-btn has-tip" onClick={() => setDarkMode((current) => !current)} aria-label="Megjelenés váltása" data-tip="Megjelenés váltása"><Icon name={darkMode ? 'sun' : 'moon'} /></button>
            <div className="menu-wrap">
              <button type="button" className="profile-chip" onClick={() => setProfileMenuOpen((open) => !open)} aria-haspopup="true" aria-expanded={profileMenuOpen}><span className="avatar avatar--sm">RD</span><span className="profile-chip__name">Rácz Dorina</span><Icon name="chevron-down" className="icon icon--sm" /></button>
              {profileMenuOpen && <div className="dropdown" role="menu"><div className="dropdown__header"><strong>Rácz Dorina</strong><span>demo@itinera.hu</span></div><a href="#/profile" className="dropdown__item" role="menuitem"><Icon name="user" />Profil és beállítások</a><a href="#/favorites" className="dropdown__item" role="menuitem"><Icon name="heart" />Kedvencek</a><button type="button" className="dropdown__item" role="menuitem" onClick={() => window.location.hash = '#/dashboard'}><Icon name="logout" />Kijelentkezés</button></div>}
            </div>
          </div>
        </header>
        <main className="content" tabIndex={-1}><ViewContent view={view} /></main>
      </div>
      <nav className="bottom-nav" aria-label="Mobil fő navigáció">{navigation.filter((item) => ['dashboard', 'trips', 'generate', 'budget', 'favorites'].includes(item.view)).map((item) => <a key={item.view} href={`#/${item.view}`} className={`bottom-nav__link${view === item.view ? ' is-active' : ''}`}><Icon name={item.icon} /><span>{item.view === 'generate' ? 'Generálás' : item.view === 'favorites' ? 'Kedvencek' : item.label}</span></a>)}</nav>
    </div>
  );
}

function ViewContent({ view }: { view: View }) {
  if (view === 'dashboard') return <Dashboard />;
  const item = navigation.find((entry) => entry.view === view);
  const label = item?.label ?? 'Profil és beállítások';
  return <section className="view"><header className="view-head"><div><p className="eyebrow">Itinera</p><h1 className="view-title">{label}</h1></div></header><div className="empty-state"><Icon name={item?.icon ?? 'sliders'} className="icon empty-state__icon" /><h2>Ez a nézet hamarosan elkészül</h2><p>A mockup teljes elemeivel és az adatbázisséma alapján épül tovább.</p><a className="btn btn--primary" href="#/dashboard">Vissza az áttekintéshez</a></div></section>;
}

function Dashboard() {
  return (
    <section className="view" data-view="dashboard">
      <div className="dash-hero">
        <div className="dash-hero__text">
          <div className="dash-hero__doodles" aria-hidden="true">
            <Doodle name="route" className="doodle dash-hero__route" />
            <Doodle name="plane" className="doodle dash-hero__plane" />
            <Doodle name="sun" className="doodle dash-hero__sun" />
            <Doodle name="cloud" className="doodle dash-hero__cloud" />
          </div>
          <p className="eyebrow">2026. november 18., szerda</p>
          <h1 className="display">Szép napot, <span className="hl">Dorina!</span></h1>
          <p className="lead">Jó utat! „Prágai hosszú hétvége”: ma a 2. nap van soron, 3 programmal.</p>
          <div className="button-row"><a className="btn btn--primary" href="#/trips"><Icon name="plus" className="icon icon--sm" />Új utazás</a><a className="btn btn--ai" href="#/generate"><Icon name="sparkle" className="icon" />Útiterv generálása AI-val</a></div>
        </div>
        <a className="feature-trip" href="#/trips/trip-prague" aria-label="Prágai hosszú hétvége megnyitása">
          <span className="feature-trip__paper" aria-hidden="true" />
          <div className="feature-trip__photo">
            <div className="media"><img src="https://images.unsplash.com/photo-1519677100203-a0e668c92439?auto=format&fit=crop&w=1400&q=85" alt="A Károly híd és a prágai vár" /></div>
            <div className="feature-trip__content">
              <div className="feature-trip__top"><span className="feature-trip__label">Most zajlik!</span><span className="status status--ongoing status--on-photo">Folyamatban</span></div>
              <div className="feature-trip__bottom"><div><h2 className="feature-trip__title">Prágai hosszú hétvége</h2><p className="feature-trip__meta"><span><Icon name="pin" className="icon icon--sm" />Prága</span><span><Icon name="calendar" className="icon icon--sm" />2026. november 17–20.</span><span><Icon name="users" className="icon icon--sm" />2 fő</span></p></div><div className="feature-trip__progress"><span className="chip chip--photo"><Icon name="calendar" className="icon" />4/4 nap megtervezve</span><span className="chip chip--photo"><Icon name="check" className="icon" />4/6 bepakolva</span><span className="chip chip--photo"><Icon name="wallet" className="icon" />158 400 Ft rögzítve</span></div></div>
            </div>
          </div>
          <InkStamp top="Prága" main="2026" bottom="Itinera" className="feature-trip__postmark" seed="trip-prague" />
        </a>
      </div>
      <div className="stat-row">
        <Stat icon="suitcase" label="Utazások" value="6" small="db" sub="3 közelgő · 1 folyamatban · 2 befejezett" />
        <Stat icon="clock" label="Következő utazásig" value="Most" sub="Úton vagy: Prága" />
        <Stat icon="wallet" label="Tervezett teljes költség" value="2 787 000" small="Ft" sub="4 aktív utazás kerete, tájékoztató árfolyamon" />
        <Stat icon="chart" label="Eddig rögzített kiadás" value="973 700" small="Ft" sub="a tervezett keret 35%-a" />
      </div>
      <div className="dash-grid">
        <section className="panel dash-grid__upcoming"><header className="panel__head"><h2 className="panel__title">Közelgő utazások</h2><a href="#/trips" className="link-arrow">Összes utazás <Icon name="arrow-right" className="icon icon--sm" /></a></header><div className="upcoming-list"><TripRow title="Prágai hosszú hétvége" meta="Prága" date="2026. november 17–20." countdown="2. nap / 4" now /><TripRow title="Tavaszi Róma kettesben" meta="Róma" date="2027. április 12–17." countdown="145 nap múlva" /><TripRow title="Évfordulós hétvége Párizsban" meta="Párizs" date="2027. június 5–9." countdown="199 nap múlva" /><TripRow title="Barcelona a barátokkal" meta="Barcelona" date="2027. augusztus 20–25." countdown="275 nap múlva" /></div></section>
        <section className="panel dash-grid__budget"><header className="panel__head"><h2 className="panel__title">Költségvetés röviden</h2><a href="#/budget" className="link-arrow">Részletek <Icon name="arrow-right" className="icon icon--sm" /></a></header><BudgetRows /></section>
        <section className="panel dash-grid__recent"><header className="panel__head"><h2 className="panel__title">Legutóbbi utazások</h2></header><ul className="recent-list"><TripRow title="Amalfi-parti napsütés" meta="Amalfi-part" date="2026. május 14–20." countdown="2026. május" /><TripRow title="Téli napok Zermattban" meta="Svájci Alpok" date="2026. február 7–12." countdown="2026. február" /></ul></section>
        <section className="panel dash-grid__quick"><header className="panel__head"><h2 className="panel__title">Gyors elérés</h2></header><div className="quick-grid"><a href="#/trips" className="quick-link"><Icon name="suitcase" /><span>Utazásaim</span></a><a href="#/budget" className="quick-link"><Icon name="wallet" /><span>Kiadások rögzítése</span></a><a href="#/map" className="quick-link"><Icon name="map" /><span>Térképnézet</span></a><a href="#/trips" className="quick-link"><Icon name="check" /><span>Csomaglista</span></a><a href="#/favorites" className="quick-link"><Icon name="heart" /><span>Kedvenc úti célok</span></a><a href="#/profile" className="quick-link"><Icon name="sliders" /><span>Beállítások</span></a></div></section>
      </div>
      <section className="dash-inspiration" aria-labelledby="dash-inspo-title"><header className="section-head"><div><h2 className="section-title" id="dash-inspo-title">Inspiráció a következő utadhoz</h2><p className="section-sub">Jelöld meg a kedvenceidet, vagy kérj rájuk útitervet egy kattintással.</p></div><p className="hand-note section-head__note" aria-hidden="true">ezek még hiányoznak a térképedről <Doodle name="arrow" className="doodle doodle--arrow" /></p><a href="#/favorites" className="link-arrow">Összes úti cél <Icon name="arrow-right" className="icon icon--sm" /></a></header><div className="inspo-grid"><InspoCard name="Amalfi-part" country="Olaszország" season="május–június, szeptember" tagline="Citromligetek, panorámautak, kristálytiszta víz" price="~75 100 Ft/fő/nap" image="1612698093158-e07ac200d44e" favorite /><InspoCard name="Lisszabon" country="Portugália" season="március–június, szeptember–október" tagline="Villamosok, fado és pastel de nata" price="~43 500 Ft/fő/nap" image="1585208798174-6cedd86e019a" favorite /><InspoCard name="Szantorini" country="Görögország" season="május–október" tagline="Kalderapanoráma és vulkanikus strandok" price="~63 200 Ft/fő/nap" image="1570077188670-e3a8d69ac5ff" /><InspoCard name="Svájci Alpok" country="Svájc" season="július–szeptember, december–március" tagline="Gleccserek, panorámavasutak, túraösvények" price="~90 900 Ft/fő/nap" image="1506905925346-21bda4d32df4" /></div></section>
    </section>
  );
}

function Stat({ icon, label, value, small, sub }: { icon: IconName; label: string; value: string; small?: string; sub: string }) {
  const doodle = icon === 'suitcase' ? 'suitcase' : icon === 'clock' ? 'plane' : icon === 'wallet' ? 'coins' : 'ticket';
  return (
    <div className="stat">
      <Doodle name={doodle as 'suitcase' | 'plane' | 'coins' | 'ticket'} className="doodle stat__doodle" />
      <span className="stat__label"><Icon name={icon} />{label}</span>
      <span className="stat__value">{value}{small && <small>{small}</small>}</span>
      <span className="stat__sub">{sub}</span>
    </div>
  );
}

function TripRow({ title, meta, date, countdown, now }: { title: string; meta: string; date: string; countdown: string; now?: boolean }) {
  const image = meta === 'Prága'
    ? 'https://images.unsplash.com/photo-1519677100203-a0e668c92439?auto=format&fit=crop&w=200&q=80'
    : meta === 'Róma'
      ? 'https://images.unsplash.com/photo-1552832230-c0197dd311b5?auto=format&fit=crop&w=200&q=80'
      : meta === 'Párizs'
        ? 'https://images.unsplash.com/photo-1502602898657-3e91760cbb34?auto=format&fit=crop&w=200&q=80'
        : meta === 'Barcelona'
          ? 'https://images.unsplash.com/photo-1583422409516-2895a77efded?auto=format&fit=crop&w=200&q=80'
          : meta === 'Amalfi-part'
            ? 'https://images.unsplash.com/photo-1612698093158-e07ac200d44e?auto=format&fit=crop&w=200&q=80'
            : 'https://images.unsplash.com/photo-1506905925346-21bda4d32df4?auto=format&fit=crop&w=200&q=80';
  return (
    <article className="trip-row">
      <span className="trip-row__thumb media" style={{ backgroundImage: `url("${image}")`, backgroundSize: 'cover', backgroundPosition: 'center' }} />
      <span className="trip-row__text">
        <span className="trip-row__title">{title}</span>
        <span className="trip-row__meta"><span><Icon name="pin" className="icon" />{meta}</span><span><Icon name="calendar" className="icon" />{date}</span></span>
      </span>
      <span className="trip-row__aside"><span className={`countdown-pill${now ? ' countdown-pill--now' : ''}`}>{countdown}</span></span>
    </article>
  );
}

function BudgetRows() {
  const rows = [
    { title: 'Prágai hosszú hétvége', spent: '158 400 Ft', budget: '180 000 Ft', pct: 88, remaining: 'Még 21 600 Ft', warning: true },
    { title: 'Tavaszi Róma kettesben', spent: '878 €', budget: '1800 €', pct: 49, remaining: 'Még 922 €', warning: false },
    { title: 'Évfordulós hétvége Párizsban', spent: '586 €', budget: '1600 €', pct: 37, remaining: 'Még 1014 €', warning: false },
    { title: 'Barcelona a barátokkal', spent: '600 €', budget: '3200 €', pct: 19, remaining: 'Még 2600 €', warning: false },
  ];
  return (
    <div className="budget-rows">
      {rows.map((row) => (
        <div className="budget-row" key={row.title}>
          <div className="budget-row__head"><a className="budget-row__name" href="#/budget">{row.title}</a><span className="budget-row__nums"><strong>{row.spent}</strong> / {row.budget}</span></div>
          <div className={`bar${row.warning ? ' bar--warn' : ''}`}><span className="bar__fill" style={{ width: `${row.pct}%` }} /></div>
          <div className="budget-row__foot"><span>{row.pct}% elköltve</span>{row.warning ? <span className="is-warn">{row.remaining}</span> : <span>{row.remaining}</span>}</div>
        </div>
      ))}
      <div className="budget-total"><span>Összesen még elkölthető</span><strong>1 813 300 Ft</strong></div>
    </div>
  );
}

function InspoCard({ name, country, season, tagline, price, image, favorite }: { name: string; country: string; season: string; tagline: string; price: string; image: string; favorite?: boolean }) {
  return (
    <article className="inspo-card">
      <div className="postage inspo-card__stamp">
        <div className="media inspo-card__media"><img src={`https://images.unsplash.com/photo-${image}?auto=format&fit=crop&w=700&q=80`} alt={`${name} látképe`} /></div>
        <span className="inspo-card__value">{price}</span>
        <button type="button" className={`icon-btn icon-btn--photo icon-btn--sm inspo-card__fav${favorite ? ' is-on' : ''}`} aria-label={`${name} kedvenc státuszának váltása`}><Icon name="heart" /></button>
      </div>
      <div className="inspo-card__body">
        <div className="inspo-card__head"><div><h3 className="inspo-card__title">{name}</h3><p className="inspo-card__country">{country}</p></div>{favorite && <InkStamp top="Kedvenc" main="♥" className="inspo-card__postmark" />}</div>
        <p className="inspo-card__tagline">{tagline}</p>
        <div className="inspo-card__meta"><span className="chip chip--outline"><Icon name="calendar" className="icon" />{season}</span></div>
        <div className="inspo-card__actions"><button type="button" className="btn btn--ai btn--sm"><Icon name="sparkle" className="icon icon--sm" />Útiterv AI-val</button><button type="button" className="btn btn--ghost btn--sm">Új utazás</button></div>
      </div>
    </article>
  );
}
