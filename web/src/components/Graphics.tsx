export type IconName = 'compass' | 'suitcase' | 'sparkle' | 'wallet' | 'map' | 'heart' | 'sliders' | 'logout' | 'plus' | 'moon' | 'sun' | 'menu' | 'x' | 'chevron-down' | 'user' | 'users' | 'calendar' | 'clock' | 'chart' | 'plane' | 'pin' | 'check' | 'arrow-right' | 'arrow-left' | 'ticket' | 'eye' | 'eye-off' | 'info' | 'search' | 'star' | 'edit' | 'bed' | 'note' | 'alert' | 'train' | 'car' | 'bus' | 'ship' | 'checklist' | 'camera' | 'landmark' | 'utensils' | 'coffee' | 'leaf' | 'bag' | 'share' | 'more' | 'chevron-up' | 'grip' | 'trash' | 'lock' | 'copy' | 'download' | 'refresh';

export function Icon({ name, className = 'icon' }: { name: IconName; className?: string }) {
  return <svg className={className} aria-hidden="true"><use href={`#i-${name}`} /></svg>;
}

export function Doodle({ name, className = 'doodle' }: { name: 'route' | 'plane' | 'sun' | 'cloud' | 'suitcase' | 'coins' | 'ticket' | 'mountains' | 'balloon' | 'arrow' | 'compass' | 'star' | 'heart' | 'map'; className?: string }) {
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

export function InkStamp({ top, main, bottom, className = '', seed = '' }: { top: string; main: string; bottom?: string; className?: string; seed?: string }) {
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

export function MockupSprite() {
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
        <symbol id="i-arrow-left" viewBox="0 0 24 24"><path d="M19 12H5M11 6l-6 6 6 6"/></symbol>
        <symbol id="i-chart" viewBox="0 0 24 24"><path d="M4 20V10M10 20V4M16 20v-7M22 20H2"/></symbol>
        <symbol id="i-ticket" viewBox="0 0 24 24"><path d="M2.5 9a3 3 0 0 1 0 6v2.5a2 2 0 0 0 2 2h15a2 2 0 0 0 2-2V15a3 3 0 0 1 0-6V6.5a2 2 0 0 0-2-2h-15a2 2 0 0 0-2 2z"/><path d="M14 4.5v2M14 17.5v2M14 10.5v3"/></symbol>
        <symbol id="i-eye" viewBox="0 0 24 24"><path d="M2 12s3.6-7 10-7 10 7 10 7-3.6 7-10 7S2 12 2 12z"/><circle cx="12" cy="12" r="3"/></symbol>
        <symbol id="i-eye-off" viewBox="0 0 24 24"><path d="M10 4.2A9.6 9.6 0 0 1 12 4c6.4 0 10 8 10 8a17 17 0 0 1-2.2 3.2M6.6 6.6A17 17 0 0 0 2 12s3.6 7 10 7a9.6 9.6 0 0 0 5.4-1.6M14.1 14.1a3 3 0 1 1-4.2-4.2M3 3l18 18"/></symbol>
        <symbol id="i-info" viewBox="0 0 24 24"><circle cx="12" cy="12" r="9"/><path d="M12 16.5v-5M12 8h.01"/></symbol>
        <symbol id="i-search" viewBox="0 0 24 24"><circle cx="10.5" cy="10.5" r="6.5"/><path d="m15.5 15.5 5 5"/></symbol>
        <symbol id="i-star" viewBox="0 0 24 24"><path d="m12 3 2.8 5.7 6.2.9-4.5 4.4 1.1 6.2-5.6-3-5.6 3 1.1-6.2L3 9.6l6.2-.9z"/></symbol>
        <symbol id="i-edit" viewBox="0 0 24 24"><path d="M12 20h9M16.5 3.5a2.1 2.1 0 0 1 3 3L8 18l-4 1 1-4z"/></symbol>
        <symbol id="i-trash" viewBox="0 0 24 24"><path d="M3 6h18M8 6V3h8v3M19 6l-1 15H6L5 6M10 10v7M14 10v7"/></symbol>
        <symbol id="i-bed" viewBox="0 0 24 24"><path d="M3 5v15M3 16.5h18M21 20v-7a3 3 0 0 0-3-3h-7.5v6.5"/><circle cx="7" cy="12" r="2"/></symbol>
        <symbol id="i-note" viewBox="0 0 24 24"><path d="M14 2.5H6.5a2 2 0 0 0-2 2v15a2 2 0 0 0 2 2h11a2 2 0 0 0 2-2V8z"/><path d="M14 2.5V8h5.5M15.5 13h-7M15.5 17h-7"/></symbol>
        <symbol id="i-alert" viewBox="0 0 24 24"><path d="M10.3 4 2.2 18a2 2 0 0 0 1.7 3h16.2a2 2 0 0 0 1.7-3L13.7 4a2 2 0 0 0-3.4 0z"/><path d="M12 9.5v4M12 17h.01"/></symbol>
        <symbol id="i-train" viewBox="0 0 24 24"><rect x="5" y="3" width="14" height="14" rx="3"/><path d="M5 10.5h14M12 3v7.5M8.5 21l1.5-4M15.5 21 14 17"/><path d="M8.5 14h.01M15.5 14h.01"/></symbol>
        <symbol id="i-car" viewBox="0 0 24 24"><path d="M5 11.5 6.8 7a2 2 0 0 1 1.9-1.3h6.6A2 2 0 0 1 17.2 7l1.8 4.5"/><rect x="3" y="11.5" width="18" height="6" rx="2"/><path d="M6 17.5V20M18 17.5V20M7 14.5h.01M17 14.5h.01"/></symbol>
        <symbol id="i-bus" viewBox="0 0 24 24"><rect x="4" y="3.5" width="16" height="14" rx="3"/><path d="M4 11h16M7 17.5V20M17 17.5V20"/><path d="M8 14.5h.01M16 14.5h.01"/></symbol>
        <symbol id="i-ship" viewBox="0 0 24 24"><path d="M2 20.5c1.5 1 3 1 4.5 0s3-1 4.5 0 3 1 4.5 0 3-1 4.5 0"/><path d="m4.5 17-1.5-5 9-3.5 9 3.5-1.5 5"/><path d="M12 8.5V3.5M8 5.5h8v3.6"/></symbol>
        <symbol id="i-checklist" viewBox="0 0 24 24"><path d="M10 6.5h10M10 12h10M10 17.5h10M3.5 6.5l1.5 1.5 2.5-2.5M3.5 12l1.5 1.5 2.5-2.5M3.5 17.5 5 19l2.5-2.5"/></symbol>
        <symbol id="i-camera" viewBox="0 0 24 24"><path d="M14.5 4.5h-5L7.5 7H5a2 2 0 0 0-2 2v9a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2V9a2 2 0 0 0-2-2h-2.5z"/><circle cx="12" cy="13" r="3.2"/></symbol>
        <symbol id="i-landmark" viewBox="0 0 24 24"><path d="M3 21h18M5 17.5V10M9.5 17.5V10M14.5 17.5V10M19 17.5V10M12 3l8.5 4.5h-17z"/></symbol>
        <symbol id="i-utensils" viewBox="0 0 24 24"><path d="M4 3v6a2 2 0 0 0 2 2h2a2 2 0 0 0 2-2V3M7 3v18M20 15V3a4.5 4.5 0 0 0-4.5 4.5V13a2 2 0 0 0 2 2H20zm0 0v6"/></symbol>
        <symbol id="i-coffee" viewBox="0 0 24 24"><path d="M16.5 8.5h1.5a3.5 3.5 0 0 1 0 7h-1.5"/><path d="M3.5 8.5h13v8a4 4 0 0 1-4 4h-5a4 4 0 0 1-4-4z"/><path d="M7 2.5v2.5M10 2.5v2.5M13 2.5v2.5"/></symbol>
        <symbol id="i-leaf" viewBox="0 0 24 24"><path d="M11 20A7 7 0 0 1 9.8 6.1C15.5 5 17 4.5 19 2c1 2 2 4.2 2 8 0 5.5-4.8 10-10 10z"/><path d="M2 21c0-3 1.9-5.4 5.1-6"/></symbol>
        <symbol id="i-bag" viewBox="0 0 24 24"><path d="M5.5 7.5h13l-1 12.5a1.5 1.5 0 0 1-1.5 1.5H8a1.5 1.5 0 0 1-1.5-1.5z"/><path d="M9 10V6a3 3 0 0 1 6 0v4"/></symbol>
        <symbol id="i-download" viewBox="0 0 24 24"><path d="M12 3v12m-5-5 5 5 5-5M4 16v4h16v-4"/></symbol>
        <symbol id="i-copy" viewBox="0 0 24 24"><rect x="9" y="9" width="12" height="12" rx="2"/><path d="M5 15H4.5A1.5 1.5 0 0 1 3 13.5v-9A1.5 1.5 0 0 1 4.5 3h9A1.5 1.5 0 0 1 15 4.5V5"/></symbol>
        <symbol id="i-lock" viewBox="0 0 24 24"><rect x="4" y="10.5" width="16" height="10.5" rx="2.5"/><path d="M8 10.5V7a4 4 0 0 1 8 0v3.5"/></symbol>
        <symbol id="i-link" viewBox="0 0 24 24"><path d="M10 13.5a4.5 4.5 0 0 0 6.8.5l3-3a4.5 4.5 0 0 0-6.4-6.4l-1.7 1.7"/><path d="M14 10.5a4.5 4.5 0 0 0-6.8-.5l-3 3a4.5 4.5 0 0 0 6.4 6.4l1.7-1.7"/></symbol>
        <symbol id="i-share" viewBox="0 0 24 24"><circle cx="18" cy="5.5" r="2.5"/><circle cx="6" cy="12" r="2.5"/><circle cx="18" cy="18.5" r="2.5"/><path d="m8.2 13.2 7.6 4.1M15.8 6.7 8.2 10.8"/></symbol>
        <symbol id="i-more" viewBox="0 0 24 24"><circle cx="5" cy="12" r="1.3"/><circle cx="12" cy="12" r="1.3"/><circle cx="19" cy="12" r="1.3"/></symbol>
        <symbol id="i-chevron-up" viewBox="0 0 24 24"><path d="m6 15 6-6 6 6"/></symbol>
        <symbol id="i-grip" viewBox="0 0 24 24"><circle cx="9" cy="6" r="1.2"/><circle cx="15" cy="6" r="1.2"/><circle cx="9" cy="12" r="1.2"/><circle cx="15" cy="12" r="1.2"/><circle cx="9" cy="18" r="1.2"/><circle cx="15" cy="18" r="1.2"/></symbol>
        <symbol id="d-plane" viewBox="0 0 64 64"><path d="M8 34c10-2 30-6.5 42-9.2 5-1.1 8.2 1.6 6.2 4-2 2.4-7 3.8-12.2 4.8L14.5 40.2C11 41 7.6 37.6 8 34z" style={{ fill: 'var(--dd-paper)' }}/><path d="M28 30.5 21.6 16c-.6-1.6 1.4-2.7 2.7-1.6L38.4 27M30.4 37.6 26.3 49.5c-.5 1.6 1.5 2.6 2.7 1.5l11.2-14.7M12.4 34.5 7.6 24.6c-.6-1.4 1-2.5 2.3-1.6l8.3 8M40.5 29.6h.2M45.6 28.5h.2"/></symbol>
        <symbol id="d-sun" viewBox="0 0 64 64"><circle cx="32" cy="32" r="11" style={{ fill: 'var(--dd-a)' }}/><path d="M32 7.5v6.2M32.4 50.6v6M7.6 32.4h6M50.2 31.8h6.2M14.8 15.2l4.2 4.4M45 45.2l4.4 4M49.4 14.6l-4.4 4.6M19.2 45.4l-4.6 4"/></symbol>
        <symbol id="d-cloud" viewBox="0 0 80 48"><path d="M18 40.5c-7.8.2-12.4-6-10.2-12 1.8-5 7-7.4 11.2-6.2.8-8.2 8.2-14.4 17.2-13.4 7 .8 12 6 13 12.2 3.2-3 9.2-3.6 13 .2 4 3.4 4.6 9.2 1.8 13-1.4 3.4-4.4 6-9.2 6.2z" style={{ fill: 'var(--dd-paper)' }}/></symbol>
        <symbol id="d-route" viewBox="0 0 120 60"><path d="M8 50.4c18-1.8 22.2-20.2 38.2-22s18.2 18.2 34 12c14.2-5.6 17.6-25.4 31-29.6" style={{ strokeDasharray: '4 7' }}/><circle cx="8" cy="50.4" r="3.4" style={{ fill: 'var(--dd-b)' }}/><path d="M107 5.4l8.4 8.2M115.6 5.6l-8.6 8"/></symbol>
        <symbol id="d-suitcase" viewBox="0 0 64 60"><path d="M8.4 20.2h47.4c2.2 0 4.2 2 4.2 4.2v25.8c0 2.2-2 4.2-4.2 4.2H8.4c-2.2 0-4.2-2-4.2-4.2V24.4c0-2.2 2-4.2 4.2-4.2z" style={{ fill: 'var(--dd-b)' }}/><path d="M24.2 20v-6c0-2.2 2-4.2 4.2-4.2h7.4c2.2 0 4.2 2 4.2 4.2v6M18.2 20.4v33.8M46 20.4v33.8"/><circle cx="32.2" cy="35.6" r="6.2" style={{ fill: 'var(--dd-a)' }}/><path d="M50 26.6l4 2.4-1.4 4.2"/></symbol>
        <symbol id="d-coins" viewBox="0 0 64 56"><path d="M11.8 34v8.4c0 3.4 8.2 6.2 18.2 6.2s18.2-2.8 18.2-6.2V34" style={{ fill: 'var(--dd-a)' }}/><path d="M11.8 25.6v8.4c0 3.4 8.2 6.2 18.2 6.2s18.2-2.8 18.2-6.2v-8.4" style={{ fill: 'var(--dd-a)' }}/><ellipse cx="30" cy="25.6" rx="18.2" ry="6.2" style={{ fill: 'var(--dd-a)' }}/><circle cx="50.4" cy="16.4" r="10" style={{ fill: 'var(--dd-b)' }}/><path d="M50.4 11.4v10M47.6 13.8h4.4a2 2 0 0 1 0 4h-4"/></symbol>
        <symbol id="d-ticket" viewBox="0 0 64 40"><path d="M4 8.2h56v8a4 4 0 0 0 0 8v8H4v-8a4 4 0 0 0 0-8z" style={{ fill: 'var(--dd-a)' }}/><path d="M44 9v22.4" style={{ strokeDasharray: '3 4' }}/><path d="M12 16.4h20M12 23.6h14"/></symbol>
        <symbol id="d-mountains" viewBox="0 0 96 64"><path d="M30.5 56 52.4 17.6l10.2 14.2 6.2-8.2L91 56z" style={{ fill: 'var(--dd-c)' }}/><path d="M4.5 58 28.2 21.4 50.6 58z" style={{ fill: 'var(--dd-paper)' }}/><path d="M21.8 31.4l6.4-10 6.2 9.6-3 2-3.2-2.2-3.2 2.2zM47 23.4l5.4-5.8 4.6 6.6-2.6 1.4-2.4-1.8z" style={{ fill: 'var(--dd-paper)' }}/><path d="M2 58.2h92"/></symbol>
        <symbol id="d-balloon" viewBox="0 0 64 80"><path d="M32 5.5C19.5 5.8 11 15.6 11.2 28c.2 12.2 10.8 20.4 15.8 27.6h10.2c5-7.2 15.8-15.6 15.6-27.8C52.6 15.4 44.6 5.2 32 5.5z" style={{ fill: 'var(--dd-a)' }}/><path d="M32 5.8c-5.8 6.4-8.2 15.6-8 24.4.2 8.8 2.6 17.4 4.6 25.4M32 5.8c6 6.2 8.4 15.8 8.1 24.6-.3 8.6-2.9 17-4.8 25.2" style={{ fill: 'var(--dd-b)' }}/><path d="M27.4 56l-1.2 8.2M36.8 56l1.2 8.2"/><path d="M25.6 64.2h12.8l-1.6 9.4h-9.8z" style={{ fill: 'var(--dd-b)' }}/></symbol>
        <symbol id="d-compass" viewBox="0 0 64 64"><circle cx="32" cy="32" r="24.5" style={{ fill: 'var(--dd-paper)' }}/><path d="M32 7.5l5.2 19.4 19.2 5.1-19.2 5.2L32 56.4l-5.1-19.2L7.6 32l19.3-5.1z" style={{ fill: 'var(--dd-a)' }}/><path d="M32 20.4l2.8 8.8 8.8 2.8-8.8 2.8-2.8 8.8-2.8-8.8-8.8-2.8 8.8-2.8z" style={{ fill: 'var(--dd-b)' }}/><path d="M32 2.6v3M32 58.4v3M2.6 32h3M58.4 32h3"/></symbol>
        <symbol id="d-map" viewBox="0 0 72 56"><path d="M4 10.4 24 4.2l22.2 6.2 21.8-6.2v42l-21.8 6.2L24 46.2 4 52.4z" style={{ fill: 'var(--dd-paper)' }}/><path d="M24 4.4v41.8M46.2 10.6v41.6"/><path d="M10 38.4c6.2-10.2 14-4 20.2-12.2s12-6 18-2 10 4 14-6" style={{ strokeDasharray: '3 5' }}/><path d="M59.4 15.6l5 5M64.4 15.6l-5 5"/></symbol>
        <symbol id="d-star" viewBox="0 0 32 32"><path d="M16 2.4c1.2 8 4 11 12 13.6-8 2.2-11 5.2-12 13.8-1.2-8.8-4.2-11.8-12-13.8 8-2.6 10.8-5.6 12-13.6z" style={{ fill: 'var(--dd-a)' }}/></symbol>
        <symbol id="d-heart" viewBox="0 0 48 44"><path d="M24 40.2C10.2 30.4 3.8 22.4 6 14c1.8-7.2 11-9.2 16-3.2l2 2.8 2-2.8c5.2-6.2 14.4-4 16.2 3.2 2 8-4.2 16.2-18.2 26.2z" style={{ fill: 'var(--dd-d, var(--dd-a))' }}/></symbol>
        <symbol id="d-arrow" viewBox="0 0 80 48"><path d="M6 10.2c14.2 1.8 22.4 10 20.2 18.2-1.8 7-12.2 6.2-10-1 2.2-8 16.2-10 26.2-4 8 4.8 14.2 12 28 14.2"/><path d="M61.4 30.4l10.8 7-11.2 4.2"/></symbol>
        <symbol id="i-refresh" viewBox="0 0 24 24"><path d="M20.5 12a8.5 8.5 0 0 1-14.6 5.9L3.5 15.5M3.5 12A8.5 8.5 0 0 1 18.1 6.1l2.4 2.4M20.5 3.5v5h-5M3.5 20.5v-5h5"/></symbol>
        <symbol id="d-pin" viewBox="0 0 32 44"><path d="M16 42.2S3.8 26.4 3.8 16.2a12.2 12.2 0 0 1 24.4 0c0 10.2-12.2 26-12.2 26z" style={{ fill: 'var(--dd-b)' }}/><circle cx="16" cy="16" r="4.2" style={{ fill: 'var(--dd-paper)' }}/></symbol>
      </defs>
    </svg>
  );
}
