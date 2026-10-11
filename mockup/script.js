/* =============================================================
   Itinera – interaktív prototípus (vanilla JavaScript)
   Tartalom:
    1. Konstansok és törzsadatok
    2. Segédfüggvények (DOM, dátum, pénz, szöveg)
    3. Tárolás és alkalmazásállapot
    4. Mintaadatok
    5. Értesítések, modalok, űrlap-validáció
    6. Navigáció (hash alapú útválasztás)
    7. Közös UI-elemek (kártyák, idővonal, üres állapot)
    8. Nézetek: áttekintés, utazások, űrlap, részletek
    9. Programok, szállás, közlekedés, csomaglista
   10. Költségvetés és térkép
   11. AI-útitervgenerátor (szimuláció)
   12. Kedvencek, profil, hitelesítés (demó)
   13. Eseménykezelés és indítás
   ============================================================= */
'use strict';

/* ---------- 1. Konstansok és törzsadatok ---------- */
const STORAGE_KEY = 'itinera:data:v1';
const SESSION_KEY = 'itinera:session';
const DATA_VERSION = 1;
const DEMO_EMAIL = 'demo@itinera.hu';
const DEMO_PASSWORD = 'utazas2027';
const SVG_NS = 'http://www.w3.org/2000/svg';

const MONTHS = ['január', 'február', 'március', 'április', 'május', 'június', 'július', 'augusztus', 'szeptember', 'október', 'november', 'december'];
const MONTHS_SHORT = ['jan.', 'febr.', 'márc.', 'ápr.', 'máj.', 'jún.', 'júl.', 'aug.', 'szept.', 'okt.', 'nov.', 'dec.'];
const WEEKDAYS = ['vasárnap', 'hétfő', 'kedd', 'szerda', 'csütörtök', 'péntek', 'szombat'];

const CURRENCIES = {
  HUF: 'Forint (Ft)',
  EUR: 'Euró (€)',
  USD: 'Amerikai dollár (USD)',
  GBP: 'Angol font (£)',
  CHF: 'Svájci frank (CHF)',
};
/* Tájékoztató, rögzített árfolyamok a több pénznemű összesítésekhez. */
const RATES_TO_HUF = { HUF: 1, EUR: 395, USD: 365, GBP: 465, CHF: 420 };

const TRIP_TYPES = {
  city: 'Városlátogatás',
  culture: 'Kulturális körút',
  beach: 'Tengerparti pihenés',
  nature: 'Természet és túrázás',
  food: 'Gasztronómiai utazás',
  romantic: 'Romantikus kiruccanás',
  family: 'Családi nyaralás',
  business: 'Üzleti út',
};

const ACTIVITY_CATEGORIES = {
  sight: { label: 'Látnivaló', icon: 'camera' },
  culture: { label: 'Múzeum, kultúra', icon: 'landmark' },
  food: { label: 'Étkezés', icon: 'utensils' },
  rest: { label: 'Pihenés', icon: 'coffee' },
  transport: { label: 'Közlekedés', icon: 'train' },
  nature: { label: 'Természet', icon: 'leaf' },
  shopping: { label: 'Vásárlás', icon: 'bag' },
};

const EXPENSE_CATEGORIES = {
  stay: { label: 'Szállás', icon: 'bed' },
  transport: { label: 'Közlekedés', icon: 'plane' },
  food: { label: 'Étkezés', icon: 'utensils' },
  tickets: { label: 'Programok és belépők', icon: 'ticket' },
  shopping: { label: 'Vásárlás', icon: 'bag' },
  other: { label: 'Egyéb', icon: 'wallet' },
};

const TRANSPORT_TYPES = {
  flight: { label: 'Repülő', icon: 'plane' },
  train: { label: 'Vonat', icon: 'train' },
  bus: { label: 'Busz', icon: 'bus' },
  car: { label: 'Autó', icon: 'car' },
  ferry: { label: 'Komp, hajó', icon: 'ship' },
  local: { label: 'Tömegközlekedés', icon: 'bus' },
};

const DURATIONS = [30, 45, 60, 90, 120, 150, 180, 240, 300, 480];

const PACKING_GROUPS = {
  docs: 'Dokumentumok',
  clothes: 'Ruházat',
  toiletries: 'Tisztálkodás, egészség',
  tech: 'Elektronika',
  other: 'Egyéb',
};

const STATUS_LABELS = { upcoming: 'Közelgő', ongoing: 'Folyamatban', completed: 'Befejezett' };

const TRAVEL_STYLES = {
  relax: { label: 'Pihenős', adj: 'pihentető', icon: 'coffee', tags: ['relax', 'beach', 'nature'], tripType: 'beach' },
  culture: { label: 'Kulturális', adj: 'kulturális', icon: 'landmark', tags: ['history', 'art', 'architecture'], tripType: 'culture' },
  food: { label: 'Gasztronómiai', adj: 'gasztronómiai', icon: 'utensils', tags: ['food'], tripType: 'food' },
  adventure: { label: 'Kalandos', adj: 'aktív', icon: 'leaf', tags: ['nature', 'adventure'], tripType: 'nature' },
  romantic: { label: 'Romantikus', adj: 'romantikus', icon: 'heart', tags: ['romantic', 'food', 'photo'], tripType: 'romantic' },
};

const INTERESTS = {
  history: 'Történelem',
  art: 'Múzeumok, művészet',
  food: 'Gasztronómia',
  hidden: 'Kevésbé turistás helyek',
  architecture: 'Építészet',
  nature: 'Természet, túrázás',
  beach: 'Tengerpart',
  shopping: 'Vásárlás',
  nightlife: 'Éjszakai élet',
  photo: 'Fotózás',
};

/** Az érdeklődési kör címkéjének osztályai az űrlap kiválasztott címkéivel egyezően: a listabeli helye adja
 *  a színt (mustár, minden második rózsa, minden harmadik égszínkék) és a dőlést (páros helyen jobbra). */
function interestChipClass(key) {
  const n = Object.keys(INTERESTS).indexOf(key) + 1;
  const tone = n % 3 === 0 ? 'sky' : n % 2 === 0 ? 'rose' : 'mustard';
  return `chip chip--interest chip--${tone}${n % 2 === 0 ? ' chip--tilt-right' : ''}`;
}

const PACES = {
  relaxed: { label: 'Laza', desc: 'Napi 2–3 program, sok szabadidő', dots: 1 },
  balanced: { label: 'Kiegyensúlyozott', desc: 'Napi 3–4 program, szünetekkel', dots: 2 },
  intense: { label: 'Intenzív', desc: 'Napi 5–6 program, korai kezdés', dots: 3 },
};

const DETAIL_TABS = {
  overview: 'Áttekintés',
  itinerary: 'Napi útiterv',
  logistics: 'Szállás és közlekedés',
  budget: 'Költségvetés',
  map: 'Térkép',
  packing: 'Csomaglista',
};

/* Úti célok: kép (Unsplash), leírás és felismerési minta a szövegértelmezéshez. */
const DESTINATIONS = {
  rome: {
    name: 'Róma', country: 'Olaszország', img: '1552832230-c0197dd311b5', alt: 'A Colosseum alkonyatkor',
    tagline: 'Ókori romok, római tészta, esti piazzák', season: 'április–június, szeptember–október', daily: 140,
    match: /\b(rom(a|aba|aban|abol|at|ai|aig|ara)|rome)\b/,
    intro: 'Róma rétegesen mutatja meg magát: az ókori romok mellett hangulatos negyedek és családi trattoriák várnak.',
  },
  paris: {
    name: 'Párizs', country: 'Franciaország', img: '1502602898657-3e91760cbb34', alt: 'Az Eiffel-torony a Szajna felől',
    tagline: 'Múzeumok, bisztrók, szajnai séták', season: 'április–június, szeptember', daily: 170,
    match: /\b(parizs\w*|paris)\b/,
    intro: 'Párizsban a nagy múzeumok és a kis bisztrók egyformán fontosak: a terv mindkettőnek hagy időt.',
  },
  barcelona: {
    name: 'Barcelona', country: 'Spanyolország', img: '1583422409516-2895a77efded', alt: 'Az Eixample negyed és a Sagrada Família felülről',
    tagline: 'Gaudí, tapas és tengerpart', season: 'május–június, szeptember', daily: 130,
    match: /\bbarcelon\w*/,
    intro: 'Barcelona egyszerre nagyváros és tengerparti üdülőhely: Gaudí épületei után a strand és a tapasbárok következnek.',
  },
  amalfi: {
    name: 'Amalfi-part', country: 'Olaszország', img: '1612698093158-e07ac200d44e', alt: 'Amalfi színes házai a sziklafalon',
    tagline: 'Citromligetek, panorámautak, kristálytiszta víz', season: 'május–június, szeptember', daily: 190,
    match: /\b(amalfi\w*|positano\w*|sorrent\w*|ravello\w*)/,
    intro: 'Az Amalfi-parton a távolságok kicsik, a szintkülönbségek nagyok: a napokat egy-egy település köré szerveztük.',
  },
  alps: {
    name: 'Svájci Alpok', country: 'Svájc', img: '1506905925346-21bda4d32df4', alt: 'Hegycsúcsok a ködtenger felett Zermatt közelében',
    tagline: 'Gleccserek, panorámavasutak, túraösvények', season: 'július–szeptember, december–március', daily: 230,
    match: /\b(alpok\w*|alpesi|alps|zermatt\w*|svajc\w*|matterhorn)/,
    intro: 'Zermatt környékén az időjárás diktál: a kilátós programokat a reggeli órákra tettük, amikor a legtisztább az ég.',
  },
  lisbon: {
    name: 'Lisszabon', country: 'Portugália', img: '1585208798174-6cedd86e019a', alt: 'Sárga villamos Lisszabon belvárosában',
    tagline: 'Villamosok, fado és pastel de nata', season: 'március–június, szeptember–október', daily: 110,
    match: /\b(lisszabon\w*|lisbon\w*|lisboa)/,
    intro: 'Lisszabon dombos, kanyargós és barátságos: a terv a villamosvonalakat és a kilátópontokat is kihasználja.',
  },
  prague: {
    name: 'Prága', country: 'Csehország', img: '1519677100203-a0e668c92439', alt: 'A Károly híd és a prágai vár',
    tagline: 'Gótikus tornyok, sörkertek, macskaköves utcák', season: 'április–május, szeptember, advent', daily: 95,
    match: /\b(praga\w*|praha|prague)/,
    intro: 'Prága gyalog a legszebb: a napok egy-egy városrész köré épülnek, kevés tömegközlekedéssel.',
  },
  venice: {
    name: 'Velence', country: 'Olaszország', img: '1534113414509-0eec2bfb493f', alt: 'Csendes csatorna Velencében',
    tagline: 'Csatornák, bacarók és lagúnaszigetek', season: 'március–május, október', daily: 180,
    match: /\b(velenc\w*|venezia|venice)/,
    intro: 'Velencében érdemes korán kelni és elkeveredni: a terv a fő látnivalók mellett csendes negyedeket is tartalmaz.',
  },
  santorini: {
    name: 'Szantorini', country: 'Görögország', img: '1570077188670-e3a8d69ac5ff', alt: 'Oia fehér házai naplementekor',
    tagline: 'Kalderapanoráma és vulkanikus strandok', season: 'május–október', daily: 160,
    match: /\b(szantorin\w*|santorin\w*)/,
    intro: 'Szantorinin a naplemente a nap fő eseménye: a délutánokat ehhez igazítottuk.',
  },
  cinque: {
    name: 'Cinque Terre', country: 'Olaszország', img: '1516483638261-f4dbaf036963', alt: 'Manarola színes házai a sziklaparton',
    tagline: 'Színes falvak és parti ösvények', season: 'április–június, szeptember', daily: 150,
    match: /\b(cinque terre|manarola|vernazza)/,
    intro: 'Az öt falut vonat és parti ösvények kötik össze: a terv mindkettőt használja.',
  },
};
const EXTRA_DESTINATION_SUGGESTIONS = ['Bécs', 'Krakkó', 'Dubrovnik', 'Isztambul', 'London', 'Amszterdam', 'Koppenhága', 'Kréta', 'Firenze', 'Berlin'];

/* ---------- 2. Segédfüggvények ---------- */
const $ = (sel, root = document) => root.querySelector(sel);
const $$ = (sel, root = document) => Array.from(root.querySelectorAll(sel));

/** Biztonságos DOM-építés: a szöveg mindig textContent-ként kerül be. */
function el(tag, attrs, ...children) {
  const node = document.createElement(tag);
  setAttrs(node, attrs);
  appendChildren(node, children);
  return node;
}
function svgEl(tag, attrs, ...children) {
  const node = document.createElementNS(SVG_NS, tag);
  setAttrs(node, attrs);
  appendChildren(node, children);
  return node;
}
function setAttrs(node, attrs) {
  if (!attrs) return;
  for (const [key, value] of Object.entries(attrs)) {
    if (value === null || value === undefined || value === false) continue;
    if (key === 'class') node.setAttribute('class', value);
    else if (key === 'text') node.textContent = value;
    else if (key.startsWith('on') && typeof value === 'function') node.addEventListener(key.slice(2), value);
    else if (value === true) node.setAttribute(key, '');
    else node.setAttribute(key, String(value));
  }
}
function appendChildren(node, children) {
  for (const child of children.flat(Infinity)) {
    if (child === null || child === undefined || child === false) continue;
    node.append(child instanceof Node ? child : document.createTextNode(String(child)));
  }
}
function icon(name, cls = 'icon') {
  const svg = document.createElementNS(SVG_NS, 'svg');
  svg.setAttribute('class', cls);
  svg.setAttribute('aria-hidden', 'true');
  const use = document.createElementNS(SVG_NS, 'use');
  use.setAttribute('href', `#i-${name}`);
  svg.append(use);
  return svg;
}
/** Kézzel rajzolt díszítő firka a #d-* szimbólumokból (mindig aria-hidden). */
function doodle(name, cls = '') {
  const svg = document.createElementNS(SVG_NS, 'svg');
  svg.setAttribute('class', `doodle ${cls}`.trim());
  svg.setAttribute('aria-hidden', 'true');
  const use = document.createElementNS(SVG_NS, 'use');
  use.setAttribute('href', `#d-${name}`);
  svg.append(use);
  return svg;
}
/** Kör alakú postai bélyegző (pl. úti cél + év). */
function postmarkEl(top, main, bottom, cls = '') {
  return el('span', { class: `postmark ${cls}`.trim(), 'aria-hidden': 'true' },
    el('span', { class: 'postmark__ring' },
      el('span', { class: 'postmark__top', text: top }),
      el('strong', { class: 'postmark__main', text: main }),
      bottom ? el('span', { class: 'postmark__bottom', text: bottom }) : null));
}
/**
 * Vektoros gumibélyegző-lenyomat: kissé szabálytalan, változó vastagságú gyűrű, íves felirat,
 * egyenetlen nyomás és apró festékhiányok. Tiszta SVG, ezért minden nagyításon éles marad.
 * A szabálytalanság a szövegből számolt magból jön, így ugyanaz a pecsét mindig ugyanúgy néz ki.
 */
let inkStampSeq = 0;
function inkStampEl(top, main, bottom, cls = '', seedKey = '') {
  const rnd = mulberry32(hashString(`${seedKey}|${top}|${main}|${bottom}`));
  const C = 60;
  const wave = (amps) => {
    const parts = amps.map((a, i) => ({ a, k: i + 2, p: rnd() * Math.PI * 2 }));
    return (t) => parts.reduce((sum, w) => sum + w.a * Math.sin(w.k * t + w.p), 0);
  };
  const outline = (radius, t) => [C + radius * Math.cos(t), C + radius * Math.sin(t)];
  const loop = (radiusAt, reverse = false) => {
    const pts = [];
    for (let i = 0; i < 160; i++) {
      const t = ((reverse ? 160 - i : i) / 160) * Math.PI * 2;
      pts.push(outline(radiusAt(t), t).map((v) => v.toFixed(2)).join(' '));
    }
    return `M${pts.join('L')}Z`;
  };
  const shape = wave([1.3, 0.8, 0.45]);
  const thickness = wave([0.55, 0.35]);
  const ring = loop((t) => 56.5 + shape(t)) + loop((t) => 51.8 + shape(t) - thickness(t), true);
  const dashed = loop((t) => 46 + shape(t) * 0.8);

  const id = `ink-stamp-${++inkStampSeq}`;
  const arcPath = (r, upper, key) => svgEl('path', {
    id: `${id}-${key}`, fill: 'none',
    d: upper ? `M${C - r} ${C}A${r} ${r} 0 0 1 ${C + r} ${C}` : `M${C - r} ${C}A${r} ${r} 0 0 0 ${C + r} ${C}`,
  });
  const arcText = (text, key) => (text ? svgEl('text', { class: 'inkstamp__label', 'font-size': Math.min(11, 92 / (text.length * 0.86)).toFixed(2) },
    svgEl('textPath', { href: `#${id}-${key}`, startOffset: '50%', 'text-anchor': 'middle', text: text.toLocaleUpperCase('hu') })) : null);
  const mainSize = main.length <= 1 ? 40 : Math.min(28, 70 / (main.length * 0.62));
  // A pecsét elemei; kétszer rajzoljuk: alul papírszínű körvonalként (fotón ettől olvasható), felül tintával
  const marks = () => [
    svgEl('path', { class: 'inkstamp__ring', d: ring, 'fill-rule': 'evenodd' }),
    svgEl('path', { class: 'inkstamp__dash', d: dashed }),
    arcText(top, 'top'),
    arcText(bottom, 'bottom'),
    svgEl('text', { class: 'inkstamp__main', x: C, y: C + mainSize * 0.36, 'font-size': mainSize.toFixed(2), 'text-anchor': 'middle', text: main }),
  ];

  const angle = rnd() * 360;
  const specks = [];
  for (let i = 0; i < 64; i++) {
    const t = rnd() * Math.PI * 2;
    const r = Math.sqrt(rnd()) * 58;
    specks.push(svgEl('circle', { cx: (C + r * Math.cos(t)).toFixed(2), cy: (C + r * Math.sin(t)).toFixed(2), r: (0.3 + rnd() * rnd() * 1.3).toFixed(2), fill: '#000' }));
  }
  for (let i = 0; i < 4; i++) {
    const t = rnd() * Math.PI * 2;
    const r = 30 + rnd() * 26;
    specks.push(svgEl('ellipse', {
      cx: (C + r * Math.cos(t)).toFixed(2), cy: (C + r * Math.sin(t)).toFixed(2),
      rx: (2 + rnd() * 3).toFixed(2), ry: '0.45', fill: '#000',
      transform: `rotate(${(rnd() * 180).toFixed(0)} ${(C + r * Math.cos(t)).toFixed(2)} ${(C + r * Math.sin(t)).toFixed(2)})`,
    }));
  }

  return el('span', { class: `inkstamp ${cls}`.trim(), 'aria-hidden': 'true' },
    svgEl('svg', { viewBox: '0 0 120 120', focusable: 'false' },
      svgEl('defs', {},
        arcPath(32.5, true, 'top'),
        arcPath(40.5, false, 'bottom'),
        svgEl('linearGradient', { id: `${id}-press`, gradientTransform: `rotate(${angle.toFixed(0)} .5 .5)` },
          svgEl('stop', { offset: '0', 'stop-color': '#fff' }),
          svgEl('stop', { offset: '.55', 'stop-color': '#fff' }),
          svgEl('stop', { offset: '1', 'stop-color': '#a6a6a6' })),
        svgEl('mask', { id: `${id}-wear`, maskUnits: 'userSpaceOnUse', x: '-10', y: '-10', width: '140', height: '140' },
          svgEl('rect', { x: '-10', y: '-10', width: '140', height: '140', fill: `url(#${id}-press)` }),
          specks)),
      svgEl('g', { class: 'inkstamp__halo' }, marks()),
      svgEl('g', { mask: `url(#${id}-wear)` }, marks())));
}
function fillSelect(select, entries, value) {
  if (!select) return;
  select.replaceChildren(...entries.map(([val, label]) => el('option', { value: val, text: label })));
  if (value !== undefined) select.value = value;
}

function uid(prefix = 'id') {
  return `${prefix}-${Date.now().toString(36)}${Math.random().toString(36).slice(2, 7)}`;
}
function clamp(n, min, max) { return Math.min(max, Math.max(min, n)); }
function debounce(fn, ms) {
  let t;
  return (...args) => { clearTimeout(t); t = setTimeout(() => fn(...args), ms); };
}
function sleep(ms) { return new Promise((resolve) => setTimeout(resolve, ms)); }
function prefersReducedMotion() {
  return window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
}

/** Ékezetek nélküli, kisbetűs alak a kereséshez és szövegértelmezéshez. */
function normalize(str) {
  return String(str || '').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '');
}
function hashString(str) {
  let h = 2166136261;
  for (let i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}
/** Determinisztikus álvéletlen-generátor (azonos bemenet → azonos eredmény). */
function mulberry32(seed) {
  let a = seed >>> 0;
  return function () {
    a |= 0; a = (a + 0x6D2B79F5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
function initials(name) {
  const parts = String(name || '').trim().split(/\s+/).filter(Boolean);
  if (!parts.length) return '?';
  return (parts[0][0] + (parts.length > 1 ? parts[parts.length - 1][0] : '')).toUpperCase();
}
/** Magyar névsorrend: a keresztnév az utolsó szó. */
function firstName(name) {
  const parts = String(name || '').trim().split(/\s+/).filter(Boolean);
  return parts.length ? parts[parts.length - 1] : '';
}
function isValidEmail(v) { return /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(String(v || '').trim()); }
function parseAmount(v) {
  if (v === null || v === undefined || String(v).trim() === '') return null;
  const n = Number(String(v).replace(/\s/g, '').replace(',', '.'));
  return Number.isFinite(n) ? n : NaN;
}
function capitalize(s) { s = String(s || '').trim(); return s ? s[0].toUpperCase() + s.slice(1) : s; }

/* Dátumok – a dátumokat 'ÉÉÉÉ-HH-NN' szövegként tároljuk, helyi idő szerint értelmezzük. */
const pad = (n) => String(n).padStart(2, '0');
function parseDate(str) {
  const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(String(str || ''));
  if (!m) return null;
  const d = new Date(+m[1], +m[2] - 1, +m[3]);
  return Number.isNaN(d.getTime()) || d.getMonth() !== +m[2] - 1 ? null : d;
}
function toISODate(d) { return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`; }
function today() { const n = new Date(); return new Date(n.getFullYear(), n.getMonth(), n.getDate()); }
function todayISO() { return toISODate(today()); }
function addDays(d, n) { const r = new Date(d); r.setDate(r.getDate() + n); return r; }
function diffDays(a, b) {
  return Math.round((Date.UTC(b.getFullYear(), b.getMonth(), b.getDate()) - Date.UTC(a.getFullYear(), a.getMonth(), a.getDate())) / 86400000);
}
function formatDate(str, { weekday = false, year = true } = {}) {
  const d = parseDate(str);
  if (!d) return '–';
  let s = year ? `${d.getFullYear()}. ${MONTHS[d.getMonth()]} ${d.getDate()}.` : `${MONTHS[d.getMonth()]} ${d.getDate()}.`;
  if (weekday) s += `, ${WEEKDAYS[d.getDay()]}`;
  return s;
}
function formatShortDate(str) {
  const d = parseDate(str);
  return d ? `${MONTHS_SHORT[d.getMonth()]} ${d.getDate()}.` : '–';
}
function formatDateRange(start, end) {
  const a = parseDate(start), b = parseDate(end);
  if (!a || !b) return '–';
  if (a.getFullYear() === b.getFullYear() && a.getMonth() === b.getMonth()) {
    return a.getDate() === b.getDate()
      ? formatDate(start)
      : `${a.getFullYear()}. ${MONTHS[a.getMonth()]} ${a.getDate()}–${b.getDate()}.`;
  }
  if (a.getFullYear() === b.getFullYear()) {
    return `${a.getFullYear()}. ${MONTHS[a.getMonth()]} ${a.getDate()}. – ${MONTHS[b.getMonth()]} ${b.getDate()}.`;
  }
  return `${formatDate(start)} – ${formatDate(end)}`;
}
function formatDateTime(str) {
  if (!str) return '–';
  const [date, time] = String(str).split('T');
  return `${formatShortDate(date)} ${time ? time.slice(0, 5) : ''}`.trim();
}
function timeToMinutes(t) {
  const m = /^(\d{1,2}):(\d{2})/.exec(String(t || ''));
  return m ? (+m[1]) * 60 + (+m[2]) : 0;
}
function minutesToTime(min) {
  const m = ((Math.round(min) % 1440) + 1440) % 1440;
  return `${pad(Math.floor(m / 60))}:${pad(m % 60)}`;
}
function endTime(time, duration) { return minutesToTime(timeToMinutes(time) + (Number(duration) || 0)); }
function formatDuration(min) {
  min = Number(min) || 0;
  if (min < 60) return `${min} perc`;
  const h = Math.floor(min / 60), m = min % 60;
  return m ? `${h} óra ${m} perc` : `${h} óra`;
}

/* Pénz */
function formatMoney(amount, currency = 'EUR') {
  const n = Number(amount) || 0;
  const fraction = currency === 'HUF' || Number.isInteger(Math.round(n * 100) / 100) ? 0 : 2;
  try {
    return new Intl.NumberFormat('hu-HU', {
      style: 'currency', currency, minimumFractionDigits: fraction, maximumFractionDigits: fraction,
    }).format(n);
  } catch (err) {
    return `${Math.round(n)} ${currency}`;
  }
}
function convertMoney(amount, from, to) {
  if (from === to) return Number(amount) || 0;
  const huf = (Number(amount) || 0) * (RATES_TO_HUF[from] || 1);
  return huf / (RATES_TO_HUF[to] || 1);
}
function roundMoney(amount, currency) {
  return currency === 'HUF' ? Math.round(amount / 100) * 100 : Math.round(amount);
}
function roundBudget(amount, currency) {
  return currency === 'HUF' ? Math.round(amount / 5000) * 5000 : Math.round(amount / 50) * 50;
}

/* Úti célok */
function findDestination(text) {
  const n = normalize(text);
  if (!n.trim()) return null;
  for (const [key, dest] of Object.entries(DESTINATIONS)) {
    if (dest.match.test(n)) return { key, ...dest };
  }
  return null;
}
function imgUrl(id, w = 800) {
  return `https://images.unsplash.com/photo-${id}?w=${w}&q=72&auto=format&fit=crop`;
}
function mediaEl({ imgId, label, alt }, cls = '', w = 800, eager = false) {
  const box = el('div', { class: `media ${cls}`.trim(), 'data-label': label || 'Itinera' });
  if (imgId) {
    box.append(el('img', { src: imgUrl(imgId, w), alt: alt || '', loading: eager ? 'eager' : 'lazy', decoding: 'async' }));
  } else {
    box.classList.add('media--fallback');
  }
  return box;
}
function tripMedia(trip, cls = '', w = 800, eager = false) {
  const d = DESTINATIONS[trip.destKey];
  return mediaEl({ imgId: d && d.img, label: trip.destination, alt: d ? d.alt : '' }, cls, w, eager);
}

/* ---------- 3. Tárolás és alkalmazásállapot ---------- */
const storage = {
  area(kind) {
    try { return kind === 'session' ? window.sessionStorage : window.localStorage; } catch (err) { return null; }
  },
  get(key, kind = 'local') {
    try {
      const s = this.area(kind);
      const raw = s && s.getItem(key);
      return raw ? JSON.parse(raw) : null;
    } catch (err) { return null; }
  },
  set(key, value, kind = 'local') {
    try { const s = this.area(kind); if (s) s.setItem(key, JSON.stringify(value)); } catch (err) { /* tároló nem elérhető */ }
  },
  remove(key) {
    try { window.localStorage.removeItem(key); } catch (err) { /* nincs teendő */ }
    try { window.sessionStorage.removeItem(key); } catch (err) { /* nincs teendő */ }
  },
};

let state = null;

const ui = {
  route: { name: null, params: {} },
  prevHash: '',
  tripFilter: 'all',
  tripSearch: '',
  tripSort: 'date-asc',
  favFilter: 'all',
  budgetFilter: 'all',
  selectedDay: {},
  mapDay: {},
  mapSelected: {},
  highlightId: null,
  genDraft: null,
  genSeed: 1,
  genLoading: false,
  genInitialized: false,
  pendingPrefill: null,
  shareTripId: null,
  drag: null,
  focusPackId: null,
  tripTipObserver: null,
};

function saveState() { storage.set(STORAGE_KEY, state); }

/** Mentett állapot ellenőrzése: hibás vagy régi adatokból is működő állapotot készít. */
function normalizeState(raw) {
  if (!raw || typeof raw !== 'object' || raw.version !== DATA_VERSION || !Array.isArray(raw.trips)) return null;
  const defaults = defaultProfile();
  const profile = { ...defaults, ...(raw.profile && typeof raw.profile === 'object' ? raw.profile : {}) };
  if (!CURRENCIES[profile.currency]) profile.currency = defaults.currency;
  if (!TRAVEL_STYLES[profile.style]) profile.style = defaults.style;
  if (!PACES[profile.pace]) profile.pace = defaults.pace;
  if (!['system', 'light', 'dark'].includes(profile.theme)) profile.theme = 'system';
  profile.interests = Array.isArray(profile.interests) ? profile.interests.filter((i) => INTERESTS[i]) : [];
  profile.notifications = { ...defaults.notifications, ...(profile.notifications || {}) };

  const num = (v, d = 0) => (Number.isFinite(Number(v)) ? Number(v) : d);
  const str = (v) => (typeof v === 'string' ? v : '');
  const trips = raw.trips
    .filter((t) => t && typeof t.id === 'string' && parseDate(t.startDate) && parseDate(t.endDate))
    .map((t) => {
      const trip = {
        ...t,
        name: str(t.name) || 'Névtelen utazás',
        destination: str(t.destination) || 'Ismeretlen úti cél',
        country: str(t.country),
        type: TRIP_TYPES[t.type] ? t.type : 'city',
        travelers: clamp(Math.round(num(t.travelers, 1)), 1, 20),
        budget: Math.max(0, num(t.budget)),
        currency: CURRENCIES[t.currency] ? t.currency : 'EUR',
        description: str(t.description),
        notes: str(t.notes),
        favorite: !!t.favorite,
        dayTitles: t.dayTitles && typeof t.dayTitles === 'object' ? t.dayTitles : {},
        activities: Array.isArray(t.activities) ? t.activities.filter((a) => a && a.id && a.title) : [],
        expenses: Array.isArray(t.expenses) ? t.expenses.filter((e) => e && e.id) : [],
        stays: Array.isArray(t.stays) ? t.stays.filter((s) => s && s.id) : [],
        transports: Array.isArray(t.transports) ? t.transports.filter((s) => s && s.id) : [],
        packing: Array.isArray(t.packing) ? t.packing.filter((p) => p && p.id && p.label) : [],
        shared: Array.isArray(t.shared) ? t.shared.filter((p) => p && p.email) : [],
      };
      if (parseDate(trip.endDate) < parseDate(trip.startDate)) trip.endDate = trip.startDate;
      const days = tripDayCount(trip);
      trip.activities.forEach((a) => {
        a.day = clamp(Math.round(num(a.day, 1)), 1, days);
        a.time = /^\d{2}:\d{2}$/.test(a.time) ? a.time : '09:00';
        a.duration = Math.max(15, num(a.duration, 60));
        a.cost = Math.max(0, num(a.cost));
        if (!ACTIVITY_CATEGORIES[a.category]) a.category = 'sight';
      });
      trip.expenses.forEach((e) => {
        e.amount = Math.max(0, num(e.amount));
        if (!EXPENSE_CATEGORIES[e.category]) e.category = 'other';
        if (!parseDate(e.date)) e.date = trip.startDate;
      });
      return trip;
    });

  return {
    version: DATA_VERSION,
    profile,
    accounts: Array.isArray(raw.accounts) && raw.accounts.length ? raw.accounts.filter((a) => a && a.email) : defaultAccounts(),
    trips,
    favorites: Array.isArray(raw.favorites) ? raw.favorites.filter((k) => DESTINATIONS[k]) : [],
  };
}

/* Utazások segédfüggvényei */
function getTrip(id) { return state.trips.find((t) => t.id === id) || null; }
function tripDayCount(trip) {
  const a = parseDate(trip.startDate), b = parseDate(trip.endDate);
  return a && b ? Math.max(1, diffDays(a, b) + 1) : 1;
}
function tripStatus(trip) {
  const t = today();
  if (t < parseDate(trip.startDate)) return 'upcoming';
  if (t > parseDate(trip.endDate)) return 'completed';
  return 'ongoing';
}
function tripSpent(trip) { return trip.expenses.reduce((sum, e) => sum + (Number(e.amount) || 0), 0); }
function daysUntil(trip) { return diffDays(today(), parseDate(trip.startDate)); }
function currentDayIndex(trip) { return clamp(diffDays(parseDate(trip.startDate), today()) + 1, 1, tripDayCount(trip)); }
function dayDateISO(trip, day) { return toISODate(addDays(parseDate(trip.startDate), day - 1)); }
function dayLabel(trip, day) {
  const d = addDays(parseDate(trip.startDate), day - 1);
  return `${day}. nap · ${MONTHS_SHORT[d.getMonth()]} ${d.getDate()}., ${WEEKDAYS[d.getDay()]}`;
}
function sortedDayItems(trip, day) {
  return trip.activities
    .filter((a) => a.day === day)
    .sort((a, b) => a.time.localeCompare(b.time) || (a.order ?? 0) - (b.order ?? 0));
}
function tripsByStatus() {
  const groups = { upcoming: [], ongoing: [], completed: [] };
  state.trips.forEach((t) => groups[tripStatus(t)].push(t));
  groups.upcoming.sort((a, b) => a.startDate.localeCompare(b.startDate));
  groups.ongoing.sort((a, b) => a.startDate.localeCompare(b.startDate));
  groups.completed.sort((a, b) => b.endDate.localeCompare(a.endDate));
  return groups;
}
/** A „legaktuálisabb” utazás: folyamatban lévő, majd a következő, végül a legutóbbi. */
function primaryTrip() {
  const g = tripsByStatus();
  return g.ongoing[0] || g.upcoming[0] || g.completed[0] || null;
}
function countdownText(trip) {
  const status = tripStatus(trip);
  if (status === 'ongoing') return `${currentDayIndex(trip)}. nap / ${tripDayCount(trip)}`;
  if (status === 'upcoming') {
    const d = daysUntil(trip);
    return d === 1 ? 'holnap' : `${d} nap múlva`;
  }
  const ago = diffDays(parseDate(trip.endDate), today());
  return ago < 31 ? `${ago} napja` : `${parseDate(trip.endDate).getFullYear()}. ${MONTHS[parseDate(trip.endDate).getMonth()]}`;
}

/* ---------- 4. Mintaadatok ---------- */
function defaultProfile() {
  return {
    name: 'Rácz Dorina',
    email: DEMO_EMAIL,
    homeCity: 'Budapest',
    currency: 'HUF',
    style: 'culture',
    pace: 'balanced',
    interests: ['history', 'food', 'hidden'],
    notifications: { reminders: true, budget: true, shared: true, newsletter: false },
    theme: 'system',
    memberSince: '2026-08-20',
  };
}
/* Megjegyzés: a prototípus nem valódi jelszókezelést végez, csak egy egyszerű ellenőrző értéket tárol. */
function passwordHash(pw) { return `h${hashString(`itinera:${pw}`).toString(36)}`; }
function defaultAccounts() { return [{ email: DEMO_EMAIL, name: 'Rácz Dorina', hash: passwordHash(DEMO_PASSWORD) }]; }

function act(day, time, duration, title, location, category, cost = 0, note = '') {
  return { id: uid('act'), day, time, duration, title, location, category, cost, note, order: 0 };
}
function exp(title, category, amount, date, note = '') {
  return { id: uid('exp'), title, category, amount, date, note };
}
function pack(label, group, done = false) {
  return { id: uid('pk'), label, group, done, ai: false };
}

function createSeedTrips() {
  const t0 = today();
  const pragueStart = toISODate(addDays(t0, -1));
  const pragueEnd = toISODate(addDays(t0, 2));
  const pd = (n) => toISODate(addDays(t0, n - 2));

  return [
    {
      id: 'trip-rome', name: 'Tavaszi Róma kettesben', destination: 'Róma', country: 'Olaszország', destKey: 'rome',
      startDate: '2027-04-12', endDate: '2027-04-17', type: 'culture', travelers: 2, budget: 1800, currency: 'EUR',
      description: 'Régóta tervezett tavaszi utazás: ókori romok, sok séta és esténként egy-egy jó trattoria. A Vatikánt és a Galleria Borghesét előre foglaljuk.',
      favorite: true, source: 'manual', createdAt: '2026-08-28',
      dayTitles: { 1: 'Érkezés és Centro Storico', 2: 'Ókori Róma', 3: 'Vatikán és Prati', 4: 'Trastevere', 5: 'Via Appia és Borghese', 6: 'Búcsú Rómától' },
      activities: [
        act(1, '11:40', 60, 'Leonardo Express a Termini pályaudvarra', 'Fiumicino repülőtér', 'transport', 28, 'A jegyet a peronon érvényesíteni kell.'),
        act(1, '14:00', 60, 'Bejelentkezés a szállásra', "Hotel Campo de' Fiori", 'rest'),
        act(1, '16:00', 120, "Séta: Campo de' Fiori és Piazza Navona", 'Piazza Navona', 'sight'),
        act(1, '19:30', 90, 'Vacsora: Da Francesco', 'Piazza del Fico 29', 'food', 70, 'Asztalfoglalás 19:30-ra, két főre.'),
        act(2, '08:30', 150, 'Colosseum, időpontos belépővel', 'Piazza del Colosseo', 'sight', 36, '15 perccel előbb érkezzünk a biztonsági ellenőrzés miatt.'),
        act(2, '11:15', 120, 'Forum Romanum és Palatinus-domb', 'Via della Salara Vecchia 5', 'sight'),
        act(2, '13:30', 75, 'Ebéd Montiban: La Taverna dei Fori Imperiali', 'Via della Madonna dei Monti 9', 'food', 56),
        act(2, '15:30', 120, 'Kapitóliumi Múzeumok', 'Piazza del Campidoglio', 'culture', 32),
        act(2, '19:30', 90, 'Aperitivo a Monti negyedben', 'Piazza della Madonna dei Monti', 'food', 40),
        act(3, '08:00', 180, 'Vatikáni Múzeumok és Sixtus-kápolna', 'Viale Vaticano', 'culture', 50, 'A jegyek a Költségvetésben, foglalási szám: VAT-77120.'),
        act(3, '11:30', 90, 'Szent Péter-bazilika és a kupola', 'Piazza San Pietro', 'sight', 20),
        act(3, '13:30', 45, 'Ebéd: Pizzarium Bonci', 'Via della Meloria 43', 'food', 30),
        act(3, '16:00', 90, 'Angyalvár és séta a Tiberis partján', 'Lungotevere Castello 50', 'sight', 32),
        act(3, '20:00', 90, 'Vacsora Pratiban', 'Via Cola di Rienzo', 'food', 80),
        act(4, '10:00', 120, 'Trastevere sikátorai', 'Piazza di Santa Maria in Trastevere', 'sight'),
        act(4, '12:30', 60, 'Ebéd: Da Enzo al 29', 'Via dei Vascellari 29', 'food', 60),
        act(4, '15:00', 60, 'Gianicolo-domb kilátó', 'Piazzale Giuseppe Garibaldi', 'sight'),
        act(4, '17:00', 90, 'Pihenő a szálláson', "Hotel Campo de' Fiori", 'rest'),
        act(4, '20:00', 180, 'Főzőkurzus: friss tészta és tiramisu', 'Trastevere', 'food', 150, 'Kevésbé turistás program, a foglalás már megvan.'),
        act(5, '09:00', 210, 'Via Appia Antica kerékpárral', "Parco dell'Appia Antica", 'nature', 60),
        act(5, '13:30', 60, 'Ebéd a Testaccio piacon', 'Mercato di Testaccio', 'food', 30),
        act(5, '16:00', 120, 'Galleria Borghese', 'Piazzale Scipione Borghese 5', 'culture', 44, 'Foglalás kötelező, a belépés pontosan 16:00-kor.'),
        act(5, '20:00', 120, 'Búcsúvacsora: Roscioli Salumeria', 'Via dei Giubbonari 21', 'food', 120),
        act(6, '09:30', 90, 'Trevi-kút és Pantheon reggel', 'Piazza di Trevi', 'sight'),
        act(6, '11:30', 30, 'Kijelentkezés, csomagok', "Hotel Campo de' Fiori", 'rest'),
        act(6, '14:20', 45, 'Vonat Fiumicinóra', 'Roma Termini', 'transport', 28),
      ],
      expenses: [
        exp('Repülőjegyek (BUD–FCO–BUD)', 'transport', 292, '2026-09-02', 'Két fő, feladott poggyásszal'),
        exp('Szállás előleg (30%)', 'stay', 282, '2026-09-03', "Hotel Campo de' Fiori"),
        exp('Colosseum belépők', 'tickets', 36, '2026-09-20'),
        exp('Vatikáni Múzeumok jegyek', 'tickets', 50, '2026-09-21'),
        exp('Galleria Borghese jegyek', 'tickets', 44, '2026-09-21'),
        exp('Főzőkurzus foglalás', 'tickets', 150, '2026-09-25'),
        exp('Utasbiztosítás', 'other', 24, '2026-09-28'),
      ],
      stays: [
        { id: uid('stay'), name: "Hotel Campo de' Fiori", address: 'Via del Biscione 6, 00186 Róma', checkIn: '2027-04-12', checkOut: '2027-04-17', ref: 'HCF-48213', price: 940, notes: 'Tetőterasz, reggeli 7:00–10:30. A késői érkezést jeleztük.' },
      ],
      transports: [
        { id: uid('tr'), type: 'flight', scope: 'journey', from: 'Budapest (BUD)', to: 'Róma Fiumicino (FCO)', depart: '2027-04-12T09:35', arrive: '2027-04-12T11:30', ref: 'W6 2345', cost: 146, notes: '1 feladott poggyász fejenként.' },
        { id: uid('tr'), type: 'flight', scope: 'journey', from: 'Róma Fiumicino (FCO)', to: 'Budapest (BUD)', depart: '2027-04-17T17:05', arrive: '2027-04-17T18:55', ref: 'W6 2346', cost: 146, notes: '' },
        { id: uid('tr'), type: 'train', scope: 'local', from: 'Fiumicino (FCO)', to: 'Roma Termini', depart: '2027-04-12T12:08', arrive: '2027-04-12T12:40', ref: 'Leonardo Express', cost: 28, notes: 'Félóránként indul.' },
        { id: uid('tr'), type: 'local', scope: 'local', from: 'Roma Termini', to: 'Városon belül', depart: '2027-04-13T08:00', arrive: '2027-04-16T08:00', ref: 'ATAC 72 órás jegy', cost: 37, notes: 'Metró, busz és villamos korlátlanul.' },
      ],
      packing: [
        pack('Személyi igazolvány', 'docs', true), pack('Repülőjegyek (applikációban)', 'docs', true), pack('EU egészségbiztosítási kártya', 'docs'),
        pack('Kényelmes sétacipő', 'clothes'), pack('Kendő a templomokhoz', 'clothes'), pack('Könnyű dzseki', 'clothes', true),
        pack('Naptej', 'toiletries'), pack('Powerbank', 'tech'), pack('Kulacs a nasonihoz', 'other'),
      ],
      shared: [{ name: 'Kovács Bence', email: 'bence.kovacs@pelda.hu', role: 'editor' }],
      notes: 'Templomokba vállat és térdet takaró ruha kell.\nA Colosseum-jegy időpontos: 15 perccel előbb érkezzünk.\nA nasonik (ivókutak) vize iható, vigyünk kulacsot.',
    },
    {
      id: 'trip-paris', name: 'Évfordulós hétvége Párizsban', destination: 'Párizs', country: 'Franciaország', destKey: 'paris',
      startDate: '2027-06-05', endDate: '2027-06-09', type: 'romantic', travelers: 2, budget: 1600, currency: 'EUR',
      description: 'Ötödik évforduló: múzeumok délelőtt, hosszú vacsorák este, egy nap Versailles.',
      favorite: false, source: 'manual', createdAt: '2026-09-12',
      dayTitles: { 1: 'Le Marais', 2: 'Louvre és a Szajna', 3: 'Montmartre', 4: 'Versailles', 5: 'Eiffel-torony és hazaút' },
      activities: [
        act(1, '13:00', 60, 'RER B a reptérről a belvárosba', 'Charles de Gaulle (CDG)', 'transport', 23),
        act(1, '16:00', 120, 'Le Marais és a Place des Vosges', 'Place des Vosges', 'sight'),
        act(1, '20:00', 120, 'Vacsora egy marais-i bisztróban', 'Rue Vieille du Temple', 'food', 90),
        act(2, '09:00', 180, 'Louvre – a nagy klasszikusok', 'Rue de Rivoli', 'culture', 44),
        act(2, '13:00', 60, 'Piknik a Tuileriákban', 'Jardin des Tuileries', 'food', 24),
        act(2, '15:30', 90, "Musée de l'Orangerie", 'Jardin des Tuileries', 'culture', 25),
        act(2, '20:30', 75, 'Szajna-hajózás naplementekor', 'Port de la Bourdonnais', 'sight', 36),
        act(3, '09:30', 150, 'Montmartre és a Sacré-Cœur', 'Parvis du Sacré-Cœur', 'sight'),
        act(3, '15:00', 150, "Musée d'Orsay", "Esplanade Valéry Giscard d'Estaing", 'culture', 32),
        act(4, '09:00', 300, 'Versailles-i kastély és kertek', "Place d'Armes, Versailles", 'culture', 64),
        act(5, '09:00', 150, 'Eiffel-torony, második szint', 'Champ de Mars', 'sight', 58),
      ],
      expenses: [
        exp('Repülőjegyek (BUD–CDG–BUD)', 'transport', 336, '2026-09-14'),
        exp('Szállás előleg', 'stay', 250, '2026-09-15', 'Hôtel du Petit Moulin'),
      ],
      stays: [
        { id: uid('stay'), name: 'Hôtel du Petit Moulin', address: '29–31 Rue de Poitou, 75003 Párizs', checkIn: '2027-06-05', checkOut: '2027-06-09', ref: 'PM-20931', price: 820, notes: 'Romantikus szoba kérve az évforduló miatt.' },
      ],
      transports: [
        { id: uid('tr'), type: 'flight', scope: 'journey', from: 'Budapest (BUD)', to: 'Párizs CDG (CDG)', depart: '2027-06-05T10:05', arrive: '2027-06-05T12:25', ref: 'AF 1395', cost: 168, notes: '' },
        { id: uid('tr'), type: 'flight', scope: 'journey', from: 'Párizs CDG (CDG)', to: 'Budapest (BUD)', depart: '2027-06-09T18:40', arrive: '2027-06-09T20:55', ref: 'AF 1394', cost: 168, notes: '' },
      ],
      packing: [pack('Személyi igazolvány', 'docs'), pack('Elegáns ruha a vacsorákhoz', 'clothes')],
      shared: [],
      notes: 'A Louvre keddenként zárva tart. A múzeumokba időpontos jegy kell.',
    },
    {
      id: 'trip-barcelona', name: 'Barcelona a barátokkal', destination: 'Barcelona', country: 'Spanyolország', destKey: 'barcelona',
      startDate: '2027-08-20', endDate: '2027-08-25', type: 'city', travelers: 4, budget: 3200, currency: 'EUR',
      description: 'Négyen megyünk: Gaudí, tapas, strand és egy kis éjszakai élet.',
      favorite: false, source: 'manual', createdAt: '2026-10-01', dayTitles: {},
      activities: [
        act(1, '15:00', 60, 'Bejelentkezés az apartmanba', 'Carrer de Verdi 32', 'rest'),
        act(1, '20:30', 150, 'Tapas-túra El Bornban', 'Passeig del Born', 'food', 180),
        act(2, '09:00', 120, 'Sagrada Família, toronylátogatással', 'Carrer de Mallorca 401', 'sight', 144),
        act(2, '14:00', 180, 'Strand Barcelonetán', 'Platja de la Barceloneta', 'rest'),
        act(3, '08:30', 120, 'Park Güell kora reggel', "Carrer d'Olot", 'sight', 72),
      ],
      expenses: [exp('Apartman előleg', 'stay', 600, '2026-10-02', 'Gràcia, 5 éj')],
      stays: [
        { id: uid('stay'), name: 'Apartman a Gràcia negyedben', address: 'Carrer de Verdi 32, 08012 Barcelona', checkIn: '2027-08-20', checkOut: '2027-08-25', ref: 'BCN-55190', price: 1250, notes: 'Kulcsátvétel 15:00 után, kódos dobozból.' },
      ],
      transports: [
        { id: uid('tr'), type: 'flight', scope: 'journey', from: 'Budapest (BUD)', to: 'Barcelona (BCN)', depart: '2027-08-20T11:10', arrive: '2027-08-20T13:55', ref: 'VY 8471', cost: 520, notes: 'Négy fő, kézipoggyásszal.' },
      ],
      packing: [], shared: [{ name: 'Szabó Lilla', email: 'lilla.szabo@pelda.hu', role: 'editor' }, { name: 'Tóth Márk', email: 'mark.toth@pelda.hu', role: 'viewer' }],
      notes: '',
    },
    {
      id: 'trip-prague', name: 'Prágai hosszú hétvége', destination: 'Prága', country: 'Csehország', destKey: 'prague',
      startDate: pragueStart, endDate: pragueEnd, type: 'city', travelers: 2, budget: 180000, currency: 'HUF',
      description: 'Rövid őszi kiruccanás vonattal: óváros, vár és sok cseh étel.',
      favorite: false, source: 'manual', createdAt: '2026-09-05',
      dayTitles: { 1: 'Érkezés és Óváros', 2: 'Hradzsin és Malá Strana', 3: 'Vyšehrad és Žižkov', 4: 'Hazaút' },
      activities: [
        act(1, '14:30', 60, 'Bejelentkezés a szállásra', 'Hotel U Zlatého Stromu', 'rest'),
        act(1, '16:00', 120, 'Óvárosi tér és a csillagászati óra', 'Staroměstské náměstí', 'sight'),
        act(1, '19:30', 90, 'Vacsora a Lokálban', 'Dlouhá 33', 'food', 12400),
        act(2, '09:00', 180, 'Prágai vár és a Szent Vitus-székesegyház', 'Hradčany', 'sight', 12400),
        act(2, '13:00', 60, 'Ebéd Malá Stranán', 'Malostranské náměstí', 'food', 9800),
        act(2, '15:00', 90, 'Károly híd és a Kampa-sziget', 'Karlův most', 'sight'),
        act(3, '10:00', 120, 'Vyšehrad és a temető', 'V Pevnosti 159', 'sight'),
        act(3, '13:00', 75, 'Ebéd: Café Louvre', 'Národní 22', 'food', 8600),
        act(3, '18:00', 120, 'Sörkert a Riegrovy sady parkban', 'Riegrovy sady', 'food', 6000),
        act(4, '10:00', 60, 'Kijelentkezés és reggeli', 'Hotel U Zlatého Stromu', 'rest'),
        act(4, '12:31', 420, 'Vonat haza (RegioJet)', 'Praha hlavní nádraží', 'transport'),
      ],
      expenses: [
        exp('Vonatjegyek oda-vissza (RegioJet)', 'transport', 59600, pd(-20), 'Két fő'),
        exp('Szállás (3 éj)', 'stay', 74000, pd(-18)),
        exp('Vacsora a Lokálban', 'food', 12400, pd(1)),
        exp('Prágai vár belépők', 'tickets', 12400, pd(2)),
      ],
      stays: [
        { id: uid('stay'), name: 'Hotel U Zlatého Stromu', address: 'Karlova 6, 110 00 Prága', checkIn: pragueStart, checkOut: pragueEnd, ref: 'ZS-3381', price: 74000, notes: 'Reggeli benne van az árban.' },
      ],
      transports: [
        { id: uid('tr'), type: 'train', scope: 'journey', from: 'Budapest-Keleti', to: 'Praha hl.n.', depart: `${pragueStart}T06:25`, arrive: `${pragueStart}T13:21`, ref: 'RJ 1031', cost: 29800, notes: 'Kocsi 4, ülőhely 31–32.' },
        { id: uid('tr'), type: 'train', scope: 'journey', from: 'Praha hl.n.', to: 'Budapest-Keleti', depart: `${pragueEnd}T12:31`, arrive: `${pragueEnd}T19:35`, ref: 'RJ 1036', cost: 29800, notes: '' },
      ],
      packing: [pack('Személyi igazolvány', 'docs', true), pack('Vonatjegy', 'docs', true), pack('Esernyő', 'other', true), pack('Meleg pulóver', 'clothes', true)],
      shared: [],
      notes: 'Csehországban koronával fizetünk; kártyát szinte mindenhol elfogadnak.',
    },
    {
      id: 'trip-amalfi', name: 'Amalfi-parti napsütés', destination: 'Amalfi-part', country: 'Olaszország', destKey: 'amalfi',
      startDate: '2026-05-14', endDate: '2026-05-20', type: 'beach', travelers: 2, budget: 2400, currency: 'EUR',
      description: 'Pihenős tavaszi hét Positano és Ravello között, egy nappal Caprin.',
      favorite: true, source: 'manual', createdAt: '2026-02-10', dayTitles: {},
      activities: [
        act(2, '09:00', 240, 'Sentiero degli Dei túra', 'Bomerano, Agerola', 'nature'),
        act(3, '10:00', 300, 'Hajóval Caprira, Kék-barlang', 'Marina Grande, Capri', 'sight', 150),
        act(4, '10:00', 90, 'Villa Rufolo kertjei', 'Piazza Duomo, Ravello', 'culture', 16),
        act(5, '11:00', 180, 'Strandolás a Spiaggia Grandén', 'Spiaggia Grande, Positano', 'rest', 50),
        act(5, '20:00', 120, 'Vacsora naplementekor', 'Via Cristoforo Colombo, Positano', 'food', 130),
      ],
      expenses: [
        exp('Repülőjegyek (BUD–NAP–BUD)', 'transport', 310, '2026-02-12'),
        exp('Szállás Positanóban (6 éj)', 'stay', 1260, '2026-02-15'),
        exp('Hajójegyek Caprira', 'transport', 150, '2026-05-16'),
        exp('Éttermek', 'food', 420, '2026-05-20'),
        exp('Belépők', 'tickets', 46, '2026-05-17'),
        exp('Kerámia ajándékba', 'shopping', 124, '2026-05-19'),
      ],
      stays: [{ id: uid('stay'), name: 'Villa Rosa', address: 'Via Cristoforo Colombo 127, Positano', checkIn: '2026-05-14', checkOut: '2026-05-20', ref: 'VR-1180', price: 1260, notes: 'Tengerre néző terasz.' }],
      transports: [], packing: [], shared: [], notes: '',
    },
    {
      id: 'trip-alps', name: 'Téli napok Zermattban', destination: 'Svájci Alpok', country: 'Svájc', destKey: 'alps',
      startDate: '2026-02-07', endDate: '2026-02-12', type: 'nature', travelers: 3, budget: 3000, currency: 'CHF',
      description: 'Síelés és panorámavasutak hárman. A keretet végül túlléptük, de megérte.',
      favorite: false, source: 'manual', createdAt: '2025-11-20', dayTitles: {},
      activities: [
        act(2, '09:00', 210, 'Gornergrat-vasút a Monte Rosához', 'Gornergrat Bahn, Zermatt', 'sight', 297),
        act(3, '09:00', 360, 'Síelés a Matterhorn Glacier Paradise-on', 'Matterhorn Express, Zermatt', 'nature', 0),
        act(4, '19:30', 120, 'Fondü-vacsora: Whymper-Stube', 'Bahnhofstrasse 80', 'food', 165),
      ],
      expenses: [
        exp('Apartman (5 éj)', 'stay', 1450, '2025-11-22'),
        exp('Síbérlet, 3 fő', 'tickets', 1035, '2026-02-07'),
        exp('Gornergrat-vasút', 'transport', 297, '2026-02-08'),
        exp('Éttermek és bevásárlás', 'food', 403, '2026-02-12'),
      ],
      stays: [], transports: [], packing: [], shared: [], notes: '',
    },
  ];
}

function createSeedState() {
  return {
    version: DATA_VERSION,
    profile: defaultProfile(),
    accounts: defaultAccounts(),
    trips: createSeedTrips(),
    favorites: ['amalfi', 'lisbon', 'santorini'],
  };
}

/* ---------- 5. Értesítések, modalok, űrlap-validáció ---------- */
function toast(message, type = 'success', { actionLabel, onAction, duration } = {}) {
  const region = $('#toast-region');
  const iconName = { success: 'check', error: 'alert', info: 'info', ai: 'sparkle' }[type] || 'info';
  const node = el('div', { class: `toast toast--${type}`, role: type === 'error' ? 'alert' : 'status' },
    el('span', { class: 'toast__icon' }, icon(iconName)),
    el('span', { class: 'toast__msg', text: message }));
  let timer = null;
  const dismiss = () => {
    clearTimeout(timer);
    if (!node.isConnected) return;
    node.classList.add('is-leaving');
    setTimeout(() => node.remove(), 200);
  };
  if (actionLabel && onAction) {
    node.append(el('button', { type: 'button', class: 'toast__action', onclick: () => { onAction(); dismiss(); } }, actionLabel));
  }
  node.append(el('button', { type: 'button', class: 'icon-btn icon-btn--sm', 'aria-label': 'Értesítés bezárása', onclick: dismiss }, icon('x')));
  region.append(node);
  while (region.children.length > 3) region.firstElementChild.remove();
  timer = setTimeout(dismiss, duration || (actionLabel ? 7000 : 4200));
}

function openDialog(id, focusSelector) {
  const dlg = document.getElementById(id);
  if (!dlg) return;
  if (typeof dlg.showModal === 'function') { if (!dlg.open) dlg.showModal(); } else dlg.setAttribute('open', '');
  requestAnimationFrame(() => {
    const target = (focusSelector && dlg.querySelector(focusSelector))
      || dlg.querySelector('.modal__body input:not([type="hidden"]):not([readonly]):not([type="checkbox"]), .modal__body select, .modal__body textarea');
    if (target) target.focus();
  });
}
function closeDialog(idOrEl) {
  const dlg = typeof idOrEl === 'string' ? document.getElementById(idOrEl) : idOrEl;
  if (!dlg) return;
  if (typeof dlg.close === 'function') { if (dlg.open) dlg.close(); } else dlg.removeAttribute('open');
}

/** Saját megerősítő ablak (a natív confirm() helyett). */
function confirmDialog({ title, message, confirmLabel = 'Törlés', danger = true }) {
  return new Promise((resolve) => {
    const dlg = $('#dlg-confirm');
    $('#dlg-confirm-title').textContent = title;
    $('#dlg-confirm-message').textContent = message;
    const ok = $('#dlg-confirm-ok');
    ok.textContent = confirmLabel;
    ok.className = `btn ${danger ? 'btn--danger' : 'btn--primary'}`;
    let settled = false;
    const finish = (value) => { if (!settled) { settled = true; resolve(value); } };
    ok.onclick = () => { finish(true); closeDialog(dlg); };
    dlg.addEventListener('close', () => finish(false), { once: true });
    openDialog('dlg-confirm', '[data-close]');
  });
}

function readForm(form) {
  const data = {};
  for (const [key, value] of new FormData(form).entries()) {
    if (key in data) data[key] = [].concat(data[key], value);
    else data[key] = value;
  }
  return data;
}
function getAll(form, name) {
  return $$(`[name="${name}"]:checked`, form).map((i) => i.value);
}
/** Hibák megjelenítése a mezők alatt; true, ha volt hiba. */
function showErrors(form, errors) {
  let first = null;
  $$('[data-error-for]', form).forEach((p) => {
    const name = p.dataset.errorFor;
    const msg = errors[name] || '';
    p.textContent = msg;
    const input = form.elements[name];
    if (input instanceof Element) {
      if (msg) input.setAttribute('aria-invalid', 'true');
      else input.removeAttribute('aria-invalid');
    }
    if (msg && !first) first = input instanceof Element ? input : p;
  });
  if (first && typeof first.focus === 'function') first.focus();
  return !!first;
}
function clearErrors(form) { showErrors(form, {}); }
function setLoading(btn, loading) {
  if (!btn) return;
  btn.classList.toggle('is-loading', loading);
  btn.disabled = loading;
}

/* ---------- 6. Navigáció ---------- */
const ROUTES = {
  dashboard: { view: 'dashboard', nav: 'dashboard', title: 'Áttekintés', render: renderDashboard },
  trips: { view: 'trips', nav: 'trips', title: 'Utazásaim', render: renderTrips },
  'trip-new': { view: 'trip-form', nav: 'trips', title: 'Új utazás', render: (p, o) => renderTripForm(null, o) },
  'trip-edit': { view: 'trip-form', nav: 'trips', title: 'Utazás szerkesztése', render: (p, o) => renderTripForm(p.id, o) },
  trip: { view: 'trip-detail', nav: 'trips', title: 'Utazás', render: renderTripDetail },
  generate: { view: 'generate', nav: 'generate', title: 'Útiterv generálása', render: renderGenerator },
  budget: { view: 'budget', nav: 'budget', title: 'Költségvetés', render: renderBudgetPage },
  map: { view: 'map', nav: 'map', title: 'Térkép', render: renderMapPage },
  favorites: { view: 'favorites', nav: 'favorites', title: 'Kedvencek', render: renderFavorites },
  profile: { view: 'profile', nav: 'profile', title: 'Profil és beállítások', render: renderProfile },
};

function parseHash() {
  const raw = (location.hash || '').replace(/^#\/?/, '');
  const [a, b, c] = raw.split('/').filter(Boolean).map((s) => { try { return decodeURIComponent(s); } catch (err) { return s; } });
  switch (a) {
    case 'trips': return b === 'new' ? { name: 'trip-new', params: {} } : { name: 'trips', params: {} };
    case 'trip':
      if (!b) return { name: 'trips', params: {} };
      if (c === 'edit') return { name: 'trip-edit', params: { id: b } };
      return { name: 'trip', params: { id: b, tab: DETAIL_TABS[c] ? c : 'overview' } };
    case 'budget':
    case 'map': return { name: a, params: { id: b || null } };
    case 'generate':
    case 'favorites':
    case 'profile':
    case 'dashboard': return { name: a, params: {} };
    default: return { name: 'dashboard', params: {} };
  }
}

function navigate(path, { replace = false } = {}) {
  const hash = `#/${path}`;
  if (location.hash === hash) { handleRoute(); return; }
  if (replace) {
    try { history.replaceState(null, '', hash); handleRoute(); return; } catch (err) { /* visszaesés lent */ }
  }
  location.hash = hash;
}
function goBack() {
  if (ui.prevHash && ui.prevHash !== location.hash) location.hash = ui.prevHash;
  else navigate('dashboard');
}

function handleRoute() {
  if (!getSession()) { showAuth('login'); return; }
  closeMenus();
  closeSidebar();
  const route = parseHash();
  if ((route.name === 'trip' || route.name === 'trip-edit') && !getTrip(route.params.id)) {
    toast('Ez az utazás nem található. Lehet, hogy időközben törölted.', 'error');
    navigate('trips', { replace: true });
    return;
  }
  const prev = ui.route;
  const fresh = prev.name !== route.name || prev.params.id !== route.params.id;
  if (fresh && prev.name) ui.prevHash = prev.hash || '';
  ui.route = { ...route, hash: location.hash };
  const def = ROUTES[route.name] || ROUTES.dashboard;
  $$('.view').forEach((v) => { v.hidden = v.dataset.view !== def.view; });
  setActiveNav(def.nav);
  def.render(route.params, { fresh });
  renderBreadcrumb();
  if (fresh) window.scrollTo(0, 0);
}

/** Az aktuális nézet újrarajzolása görgetés és űrlap-visszaállítás nélkül. */
function renderCurrent() {
  if (!ui.route.name) return;
  if ((ui.route.name === 'trip' || ui.route.name === 'trip-edit') && !getTrip(ui.route.params.id)) {
    navigate('trips', { replace: true });
    return;
  }
  const def = ROUTES[ui.route.name];
  if (def) def.render(ui.route.params, { fresh: false });
  renderBreadcrumb();
}
/** Állapotváltozás után: mentés + felület frissítése. */
function commit() {
  saveState();
  renderChrome();
  renderCurrent();
}

function setActiveNav(nav) {
  $$('[data-nav]').forEach((link) => {
    const active = link.dataset.nav === nav;
    link.classList.toggle('is-active', active);
    if (active) link.setAttribute('aria-current', 'page'); else link.removeAttribute('aria-current');
  });
}

function renderBreadcrumb() {
  const bc = $('#breadcrumb');
  const route = ui.route;
  const crumbs = [];
  const trip = route.params && route.params.id ? getTrip(route.params.id) : null;
  switch (route.name) {
    case 'trip-new': crumbs.push(['Utazásaim', '#/trips'], ['Új utazás']); break;
    case 'trip-edit': crumbs.push(['Utazásaim', '#/trips'], [trip.name, `#/trip/${trip.id}`], ['Szerkesztés']); break;
    case 'trip': crumbs.push(['Utazásaim', '#/trips'], [trip.name, `#/trip/${trip.id}`], [DETAIL_TABS[route.params.tab]]); break;
    case 'budget': crumbs.push(['Költségvetés', '#/budget']); if (trip) crumbs.push([trip.name]); break;
    case 'map': crumbs.push(['Térkép', '#/map']); if (trip) crumbs.push([trip.name]); break;
    default: crumbs.push([(ROUTES[route.name] || ROUTES.dashboard).title]);
  }
  const nodes = [];
  crumbs.forEach(([label, href], i) => {
    const last = i === crumbs.length - 1;
    if (i > 0) nodes.push(icon('chevron-right'));
    nodes.push(last ? el('span', { class: 'breadcrumb__current', 'aria-current': 'page', text: label }) : el('a', { href, text: label }));
  });
  bc.replaceChildren(...nodes);
  const current = crumbs[crumbs.length - 1][0];
  document.title = `${route.name === 'trip' && trip ? trip.name : current} · Itinera`;
}

/** Oldalsáv, fejléc és profilmenü frissítése. */
function renderChrome() {
  const p = state.profile;
  $('#nav-trip-count').textContent = String(state.trips.length);
  $('#topbar-avatar').textContent = initials(p.name);
  $('#topbar-name').textContent = p.name;
  $('#menu-name').textContent = p.name;
  $('#menu-email').textContent = p.email;

  const g = tripsByStatus();
  const list = [...g.ongoing, ...g.upcoming].slice(0, 3);
  const ul = $('#sidebar-upcoming');
  if (!list.length) {
    ul.replaceChildren(el('li', { class: 'mini-trips__empty', text: 'Nincs közelgő utazás.' }));
  } else {
    ul.replaceChildren(...list.map((t) => el('li', {},
      el('a', { class: 'mini-trip', href: `#/trip/${t.id}` },
        tripMedia(t, 'mini-trip__thumb', 120),
        el('span', { class: 'mini-trip__text' },
          el('span', { class: 'mini-trip__name', text: t.name }),
          el('span', { class: 'mini-trip__meta', text: tripStatus(t) === 'ongoing' ? `Most zajlik · ${countdownText(t)}` : countdownText(t) }))))));
  }
  updateThemeToggle();
}

function openSidebar() { $('#app').classList.add('sidebar-open'); }
function closeSidebar() { $('#app').classList.remove('sidebar-open'); }
function closeMenus(except) {
  $$('.dropdown').forEach((d) => {
    if (d === except) return;
    d.hidden = true;
    const btn = document.querySelector(`[data-menu="${d.id}"]`);
    if (btn) btn.setAttribute('aria-expanded', 'false');
  });
}

/* ---------- 7. Közös UI-elemek ---------- */
function statusChip(trip, extra = '') {
  const s = tripStatus(trip);
  return el('span', { class: `status status--${s} ${extra}`.trim(), text: STATUS_LABELS[s] });
}
const EMPTY_DOODLES = {
  suitcase: 'suitcase', search: 'map', calendar: 'route', wallet: 'coins', map: 'map', bed: 'moon',
  plane: 'plane', bus: 'ticket', checklist: 'suitcase', star: 'star', heart: 'heart', compass: 'compass',
};
function emptyState({ iconName = 'compass', title, text, action, compact = false }) {
  const box = el('div', { class: `empty${compact ? ' empty--compact' : ''}` },
    doodle(EMPTY_DOODLES[iconName] || 'compass', 'empty__art'),
    el('p', { class: 'empty__title', text: title }),
    text ? el('p', { class: 'empty__text', text }) : null);
  if (action) {
    box.append(el('button', { type: 'button', class: `btn ${action.cls || 'btn--primary'} btn--sm`, ...action.attrs },
      action.icon ? icon(action.icon, 'icon icon--sm') : null, action.label));
  }
  return box;
}
function catChip(category) {
  const c = ACTIVITY_CATEGORIES[category] || ACTIVITY_CATEGORIES.sight;
  return el('span', { class: 'chip cat-chip' }, icon(c.icon), c.label);
}
function countdownPill(trip) {
  return el('span', { class: `countdown-pill${tripStatus(trip) === 'ongoing' ? ' countdown-pill--now' : ''}`, text: countdownText(trip) });
}
function budgetBar(spent, budget, extraCls = '') {
  const pct = budget > 0 ? (spent / budget) * 100 : spent > 0 ? 100 : 0;
  const level = pct > 100 ? 'bar--over' : pct >= 85 ? 'bar--warn' : '';
  return el('div', {
    class: `bar ${level} ${extraCls}`.trim(), role: 'meter', 'aria-valuemin': '0', 'aria-valuemax': '100',
    'aria-valuenow': String(Math.round(Math.min(pct, 100))), 'aria-label': `A keret ${Math.round(pct)}%-a elköltve`,
  }, el('span', { class: 'bar__fill', style: `width:${Math.min(pct, 100)}%` }));
}

function tripCard(trip) {
  // Csak a lényeg látszik; a többi adat a kártyára kattintva, a részletes oldalon.
  return el('article', { class: 'trip-card' },
    el('span', { class: 'tape', 'aria-hidden': 'true' }),
    tripMedia(trip, 'trip-card__media', 800),
    el('div', { class: 'trip-card__badges' },
      el('button', {
        type: 'button', class: `icon-btn icon-btn--photo icon-btn--sm trip-card__fav${trip.favorite ? ' is-on' : ''}`,
        'data-action': 'toggle-trip-fav', 'data-id': trip.id, 'aria-pressed': String(!!trip.favorite),
        'aria-label': trip.favorite ? 'Eltávolítás a kedvencek közül' : 'Megjelölés kedvencként',
      }, icon('star'))),
    el('div', { class: 'trip-card__body' },
      el('h3', { class: 'trip-card__title' }, el('a', { href: `#/trip/${trip.id}`, text: trip.name })),
      el('p', { class: 'trip-card__dest' }, icon('pin'), [trip.destination, trip.country].filter(Boolean).join(', '))),
    el('div', { class: 'trip-card__foot' },
      el('span', { class: 'trip-card__foot-label' }, icon('calendar', 'icon icon--sm'), formatDateRange(trip.startDate, trip.endDate)),
      el('div', { class: 'trip-card__actions' },
        el('button', { type: 'button', class: 'icon-btn icon-btn--sm has-tip', 'data-action': 'edit-trip', 'data-id': trip.id, 'aria-label': `${trip.name} szerkesztése`, 'data-tip': 'Szerkesztés' }, icon('edit')),
        el('button', { type: 'button', class: 'icon-btn icon-btn--sm icon-btn--danger has-tip', 'data-action': 'delete-trip', 'data-id': trip.id, 'aria-label': `${trip.name} törlése`, 'data-tip': 'Törlés' }, icon('trash')))));
}

function tripRow(trip) {
  return el('div', { class: 'trip-row', 'data-action': 'open-trip', 'data-id': trip.id, role: 'link', tabindex: '0', 'aria-label': `${trip.name} megnyitása` },
    tripMedia(trip, 'trip-row__thumb', 200),
    el('div', { class: 'trip-row__text' },
      el('span', { class: 'trip-row__title', text: trip.name }),
      el('div', { class: 'trip-row__meta' },
        el('span', {}, icon('pin'), trip.destination),
        el('span', {}, icon('calendar'), formatDateRange(trip.startDate, trip.endDate)))),
    el('div', { class: 'trip-row__aside' }, countdownPill(trip)));
}

function inspoCard(key) {
  const d = DESTINATIONS[key];
  const fav = state.favorites.includes(key);
  const cur = state.profile.currency;
  const perDay = `~${formatMoney(roundMoney(convertMoney(d.daily, 'EUR', cur), cur), cur)}`;
  const media = mediaEl({ imgId: d.img, label: d.name, alt: d.alt }, 'inspo-card__media', 700);
  return el('article', { class: 'inspo-card' },
    el('div', { class: 'postage inspo-card__stamp' },
      media,
      el('span', { class: 'inspo-card__value', text: `${perDay}/fő/nap` }),
      el('button', {
        type: 'button', class: `icon-btn icon-btn--photo icon-btn--sm inspo-card__fav${fav ? ' is-on' : ''}`,
        'data-action': 'toggle-fav-dest', 'data-key': key, 'aria-pressed': String(fav),
        'aria-label': fav ? `${d.name} eltávolítása a kedvencek közül` : `${d.name} hozzáadása a kedvencekhez`,
      }, icon('heart'))),
    el('div', { class: 'inspo-card__body' },
      el('div', { class: 'inspo-card__head' },
        el('div', {},
          el('h3', { class: 'inspo-card__title', text: d.name }),
          el('p', { class: 'inspo-card__country', text: d.country })),
        fav ? inkStampEl('Kedvenc', '♥', '', 'inspo-card__postmark', key) : null),
      el('p', { class: 'inspo-card__tagline', text: d.tagline }),
      el('div', { class: 'inspo-card__meta' },
        el('span', { class: 'chip chip--outline' }, icon('calendar'), d.season)),
      el('div', { class: 'inspo-card__actions' },
        el('button', { type: 'button', class: 'btn btn--ai btn--sm', 'data-action': 'plan-dest', 'data-key': key }, icon('sparkle', 'icon icon--sm'), 'Útiterv AI-val'),
        el('button', { type: 'button', class: 'btn btn--ghost btn--sm', 'data-action': 'new-trip-dest', 'data-key': key }, 'Új utazás'))));
}

/* ---------- 8. Nézetek ---------- */

/* 8.1 Áttekintés */
function renderDashboard() {
  const p = state.profile;
  const g = tripsByStatus();
  const active = [...g.ongoing, ...g.upcoming];
  const hour = new Date().getHours();
  const greeting = hour < 10 ? 'Jó reggelt' : hour < 18 ? 'Szép napot' : 'Jó estét';
  $('#dash-date').textContent = `Áttekintés · ${formatDate(todayISO(), { weekday: true })}`;
  $('#dash-greeting').replaceChildren(`${greeting}, `, el('mark', { class: 'hl', text: firstName(p.name) || 'utazó' }), '!');

  let lead = 'Hová utazol legközelebb? Hozz létre egy utazást, vagy kérj egy kész útitervet az AI-tól.';
  if (g.ongoing[0]) {
    const t = g.ongoing[0];
    const day = currentDayIndex(t);
    const count = sortedDayItems(t, day).length;
    lead = `Jó utat! „${t.name}”: ma a ${day}. nap van soron, ${count ? `${count} programmal` : 'szabad programmal'}.`;
  } else if (g.upcoming[0]) {
    const t = g.upcoming[0];
    lead = `Még ${daysUntil(t)} nap, és indulsz: ${t.destination}. Addig csiszold a terveket, vagy kérj ötleteket az útitervgenerátortól.`;
  }
  $('#dash-lead').textContent = lead;

  renderFeatureTrip($('#dash-next-trip'), g.ongoing[0] || g.upcoming[0] || g.completed[0]);
  renderDashStats(g, active);

  const upcomingBox = $('#dash-upcoming');
  upcomingBox.replaceChildren(...(active.length
    ? active.slice(0, 4).map(tripRow)
    : [emptyState({ iconName: 'suitcase', title: 'Nincs közelgő utazás', text: 'Tervezd meg a következőt most.', compact: true, action: { label: 'Új utazás', icon: 'plus', attrs: { 'data-action': 'new-trip' } } })]));

  renderDashBudget($('#dash-budget'), active.slice(0, 4));

  const recent = $('#dash-recent');
  recent.replaceChildren(...(g.completed.length
    ? g.completed.slice(0, 3).map((t) => el('li', {}, tripRow(t)))
    : [el('li', { class: 'empty__text', text: 'A befejezett utazásaid itt jelennek meg.' })]));

  const usedKeys = new Set(active.map((t) => t.destKey));
  const keys = Object.keys(DESTINATIONS)
    .filter((k) => !usedKeys.has(k))
    .sort((a, b) => Number(state.favorites.includes(b)) - Number(state.favorites.includes(a)))
    .slice(0, 4);
  $('#dash-inspiration').replaceChildren(...keys.map(inspoCard));
}

function renderFeatureTrip(box, trip) {
  if (!trip) {
    box.replaceChildren(emptyState({ iconName: 'compass', title: 'Itt jelenik meg a következő utad', text: 'Hozd létre az első utazásodat, vagy generálj egy útitervet.', action: { label: 'Új utazás', icon: 'plus', attrs: { 'data-action': 'new-trip' } } }));
    return;
  }
  const status = tripStatus(trip);
  const days = tripDayCount(trip);
  const plannedDays = new Set(trip.activities.map((a) => a.day)).size;
  const packed = trip.packing.filter((i) => i.done).length;
  const label = status === 'ongoing' ? 'Most zajlik!' : status === 'upcoming' ? 'A következő kaland' : 'Legutóbbi utazás';
  const year = parseDate(trip.startDate).getFullYear();

  box.replaceChildren(el('article', { class: 'feature-trip', 'data-action': 'open-trip', 'data-id': trip.id, role: 'link', tabindex: '0', 'aria-label': `${trip.name} megnyitása` },
    el('span', { class: 'feature-trip__paper', 'aria-hidden': 'true' }),
    el('div', { class: 'feature-trip__photo' },
      tripMedia(trip, '', 1400, true),
      el('div', { class: 'feature-trip__content' },
        el('div', { class: 'feature-trip__top' },
          el('span', { class: 'feature-trip__label', text: label }),
          statusChip(trip, 'status--on-photo')),
        el('div', { class: 'feature-trip__bottom' },
          el('div', {},
            el('h2', { class: 'feature-trip__title', text: trip.name }),
            el('p', { class: 'feature-trip__meta' },
              el('span', {}, icon('pin', 'icon icon--sm'), trip.destination),
              el('span', {}, icon('calendar', 'icon icon--sm'), formatDateRange(trip.startDate, trip.endDate)),
              el('span', {}, icon('users', 'icon icon--sm'), `${trip.travelers} fő`))),
          el('div', { class: 'feature-trip__progress' },
            el('span', { class: 'chip chip--photo' }, icon('calendar'), `${plannedDays}/${days} nap megtervezve`),
            el('span', { class: 'chip chip--photo' }, icon('checklist'), trip.packing.length ? `${packed}/${trip.packing.length} bepakolva` : 'Csomaglista: üres'),
            el('span', { class: 'chip chip--photo' }, icon('wallet'), `${formatMoney(tripSpent(trip), trip.currency)} rögzítve`))))),
    inkStampEl(trip.destination.slice(0, 16), String(year), 'Itinera', 'feature-trip__postmark', trip.id)));
}

function renderDashStats(g, active) {
  const cur = state.profile.currency;
  const next = g.ongoing[0] || g.upcoming[0];
  const totalBudget = active.reduce((s, t) => s + convertMoney(t.budget, t.currency, cur), 0);
  const totalSpent = active.reduce((s, t) => s + convertMoney(tripSpent(t), t.currency, cur), 0);
  const pct = totalBudget > 0 ? Math.round((totalSpent / totalBudget) * 100) : 0;
  const stat = (iconName, doodleName, label, value, unit, sub) => el('div', { class: 'stat' },
    doodle(doodleName, 'stat__doodle'),
    el('span', { class: 'stat__label' }, icon(iconName), label),
    el('span', { class: 'stat__value' }, value, unit ? el('small', { text: unit }) : null),
    el('span', { class: 'stat__sub', text: sub }));
  let nextValue = '–', nextUnit = '', nextSub = 'Nincs tervezett utazás';
  if (next && tripStatus(next) === 'ongoing') { nextValue = 'Most'; nextSub = `Úton vagy: ${next.destination}`; }
  else if (next) { nextValue = String(daysUntil(next)); nextUnit = 'nap'; nextSub = `${next.destination} · ${formatShortDate(next.startDate)}`; }
  $('#dash-stats').replaceChildren(
    stat('suitcase', 'suitcase', 'Utazások', String(state.trips.length), 'db', `${g.upcoming.length} közelgő · ${g.ongoing.length} folyamatban · ${g.completed.length} befejezett`),
    stat('clock', 'plane', 'Következő utazásig', nextValue, nextUnit, nextSub),
    stat('wallet', 'coins', 'Tervezett teljes költség', formatMoney(roundMoney(totalBudget, cur), cur), '', `${active.length} aktív utazás kerete, tájékoztató árfolyamon`),
    stat('chart', 'ticket', 'Eddig rögzített kiadás', formatMoney(roundMoney(totalSpent, cur), cur), '', `a tervezett keret ${pct}%-a`));
}

function renderDashBudget(box, trips) {
  if (!trips.length) {
    box.replaceChildren(el('p', { class: 'empty__text', text: 'Közelgő utazás nélkül nincs mit összesíteni.' }));
    return;
  }
  const cur = state.profile.currency;
  const rows = trips.map((t) => {
    const spent = tripSpent(t);
    const pct = t.budget > 0 ? Math.round((spent / t.budget) * 100) : 0;
    const remaining = t.budget - spent;
    let status;
    if (remaining < 0) status = el('span', { class: 'is-over' }, icon('alert', 'icon icon--sm'), `Túllépés: ${formatMoney(-remaining, t.currency)}`);
    else if (pct >= 85) status = el('span', { class: 'is-warn' }, icon('alert', 'icon icon--sm'), `Még ${formatMoney(remaining, t.currency)}`);
    else status = el('span', { text: `Még ${formatMoney(remaining, t.currency)}` });
    return el('div', { class: 'budget-row' },
      el('div', { class: 'budget-row__head' },
        el('a', { class: 'budget-row__name', href: `#/budget/${t.id}`, text: t.name }),
        el('span', { class: 'budget-row__nums' }, el('strong', { text: formatMoney(spent, t.currency) }), ` / ${formatMoney(t.budget, t.currency)}`)),
      budgetBar(spent, t.budget),
      el('div', { class: 'budget-row__foot' }, el('span', { text: `${pct}% elköltve` }), status));
  });
  const total = trips.reduce((s, t) => s + convertMoney(t.budget - tripSpent(t), t.currency, cur), 0);
  box.replaceChildren(el('div', { class: 'budget-rows' }, rows),
    el('div', { class: 'budget-total' }, el('span', { text: 'Összesen még elkölthető' }), el('strong', { text: formatMoney(roundMoney(total, cur), cur) })));
}

/* 8.2 Utazások listája */
function renderTrips() {
  $('#trip-search').value = ui.tripSearch;
  $('#trip-sort').value = ui.tripSort;
  const counts = { all: state.trips.length, upcoming: 0, ongoing: 0, completed: 0 };
  state.trips.forEach((t) => { counts[tripStatus(t)]++; });
  $$('#trip-filter .segmented__btn').forEach((btn) => {
    const active = btn.dataset.filter === ui.tripFilter;
    btn.classList.toggle('is-active', active);
    btn.setAttribute('aria-pressed', String(active));
    $('.segmented__count', btn).textContent = String(counts[btn.dataset.filter]);
  });

  const q = normalize(ui.tripSearch.trim());
  let list = state.trips.filter((t) => ui.tripFilter === 'all' || tripStatus(t) === ui.tripFilter);
  if (q) list = list.filter((t) => normalize(`${t.name} ${t.destination} ${t.country}`).includes(q));
  const sorters = {
    'date-asc': (a, b) => a.startDate.localeCompare(b.startDate),
    'date-desc': (a, b) => b.startDate.localeCompare(a.startDate),
    name: (a, b) => a.name.localeCompare(b.name, 'hu'),
    budget: (a, b) => convertMoney(b.budget, b.currency, 'HUF') - convertMoney(a.budget, a.currency, 'HUF'),
  };
  list.sort(sorters[ui.tripSort] || sorters['date-asc']);

  const filtered = q || ui.tripFilter !== 'all';
  $('#trip-count').textContent = filtered ? `${list.length} találat a(z) ${state.trips.length} utazás közül` : `${list.length} utazás`;
  const grid = $('#trip-list');
  if (!state.trips.length) {
    grid.replaceChildren(emptyState({ iconName: 'suitcase', title: 'Még nincs utazásod', text: 'Hozd létre az elsőt, vagy kérj egy kész útitervet az AI-generátortól.', action: { label: 'Új utazás', icon: 'plus', attrs: { 'data-action': 'new-trip' } } }));
  } else if (!list.length) {
    grid.replaceChildren(emptyState({ iconName: 'search', title: 'Nincs a keresésnek megfelelő utazás', text: 'Próbálj más kifejezést, vagy töröld a szűrőket.', action: { label: 'Szűrők törlése', cls: 'btn--ghost', attrs: { 'data-action': 'reset-trip-filters' } } }));
  } else {
    grid.replaceChildren(...list.map(tripCard));
  }
}

/* 8.3 Új / szerkesztett utazás */
function renderTripForm(id, { fresh } = {}) {
  const form = $('#trip-form');
  const trip = id ? getTrip(id) : null;
  if (!fresh && form.dataset.key === (id || 'new')) { updateTripPreview(); return; }
  form.dataset.key = id || 'new';
  form.reset();
  clearErrors(form);
  $('#trip-form-eyebrow').textContent = trip ? 'Utazás szerkesztése' : 'Új utazás';
  $('#trip-form-title').textContent = trip ? trip.name : 'Hová utazol legközelebb?';
  $('#trip-form-sub').textContent = trip
    ? 'A dátumok rövidítésekor a kieső napok programjai az utolsó napra kerülnek.'
    : 'Add meg az alapadatokat. A napi programokat, a szállást és a kiadásokat mentés után bármikor hozzáadhatod.';
  $('#trip-form-submit').textContent = trip ? 'Változtatások mentése' : 'Utazás létrehozása';

  const prefill = ui.pendingPrefill;
  ui.pendingPrefill = null;
  const v = trip || {
    name: '', destination: prefill && prefill.destKey ? DESTINATIONS[prefill.destKey].name : '',
    type: 'city', startDate: '', endDate: '', travelers: 2, budget: '', currency: state.profile.currency, description: '',
  };
  form.elements.name.value = v.name;
  form.elements.destination.value = v.destination;
  form.elements.type.value = v.type;
  form.elements.startDate.value = v.startDate;
  form.elements.endDate.value = v.endDate;
  form.elements.travelers.value = v.travelers;
  form.elements.budget.value = v.budget;
  form.elements.currency.value = v.currency;
  form.elements.description.value = v.description;
  updateTripPreview(true);
  watchTripTip();
}

/** A „Programötletek” doboz teteje a Pénznem mező tetejével egy vonalban áll (csak kétoszlopos nézetben). */
function alignTripTip() {
  const tip = $('.form-aside > .tip-card');
  const field = $('#tf-currency');
  if (!tip || !field || !field.offsetParent) return;
  const aside = tip.parentElement;
  const layout = aside.parentElement;
  tip.style.marginTop = '';
  // Egyoszlopos (mobil) nézetben a doboz az űrlap alatt van, ott nincs mihez igazítani.
  if (getComputedStyle(layout).gridTemplateColumns.trim().split(/\s+/).length < 2) return;
  const target = field.getBoundingClientRect().top - layout.getBoundingClientRect().top;
  const current = tip.getBoundingClientRect().top - aside.getBoundingClientRect().top;
  const base = parseFloat(getComputedStyle(tip).marginTop) || 0;
  // Az oldalsáv 18 px-es térköze alá nem megyünk, így a doboz sosem ér rá az előnézetre.
  tip.style.marginTop = `${Math.max(0, base + target - current)}px`;
}
function watchTripTip() {
  if (ui.tripTipObserver || typeof ResizeObserver === 'undefined') { alignTripTip(); return; }
  // Az űrlap vagy az előnézet méretváltozásakor (hibaüzenet, betöltött kép, ablakméret) újraigazítjuk.
  ui.tripTipObserver = new ResizeObserver(() => alignTripTip());
  ui.tripTipObserver.observe($('#trip-form'));
  ui.tripTipObserver.observe($('#trip-form-preview'));
}

function updateTripPreview(force = false) {
  const form = $('#trip-form');
  const f = form.elements;
  const box = $('#trip-form-preview');
  const dest = findDestination(f.destination.value);
  const destKey = dest ? dest.key : '';
  const start = parseDate(f.startDate.value), end = parseDate(f.endDate.value);
  const days = start && end && end >= start ? diffDays(start, end) + 1 : null;
  const travelers = Math.max(1, Number(f.travelers.value) || 1);
  const budget = parseAmount(f.budget.value);
  const cur = f.currency.value;

  let card = $('.preview-card', box);
  if (!card || force || card.dataset.dest !== destKey) {
    card = el('div', { class: 'preview-card', 'data-dest': destKey },
      mediaEl({ imgId: dest && dest.img, label: f.destination.value.trim() || 'Úti cél', alt: dest ? dest.alt : '' }, 'preview-card__media', 700),
      el('div', { class: 'preview-card__body' },
        el('p', { class: 'preview-card__title' }),
        el('dl', { class: 'preview-facts' })));
    box.replaceChildren(card);
  }
  const title = $('.preview-card__title', card);
  title.textContent = f.name.value.trim() || 'Az utazás neve';
  title.classList.toggle('is-placeholder', !f.name.value.trim());
  const perDay = days && budget > 0 ? budget / days / travelers : null;
  const facts = [
    ['Úti cél', f.destination.value.trim() || '–'],
    ['Időtartam', days ? `${days} nap, ${days - 1} éj` : '–'],
    ['Utazók', `${travelers} fő`],
    ['Keret', budget > 0 ? formatMoney(budget, cur) : '–'],
    ['Fejenként / nap', perDay ? formatMoney(roundMoney(perDay, cur), cur) : '–'],
    ['Típus', TRIP_TYPES[f.type.value] || '–'],
  ];
  $('.preview-facts', card).replaceChildren(...facts.flatMap(([k, val]) => [el('dt', { text: k }), el('dd', { text: val })]));

  const hint = $('#tf-duration-hint');
  hint.classList.remove('is-ok', 'is-error');
  const hintText = $('span', hint);
  if (start && end && end < start) { hint.classList.add('is-error'); hintText.textContent = 'A hazautazás nem lehet korábban, mint az indulás.'; }
  else if (days) { hint.classList.add('is-ok'); hintText.textContent = `${days} nap, ${days - 1} éjszaka · ${formatDateRange(f.startDate.value, f.endDate.value)}`; }
  else hintText.textContent = 'Válaszd ki az indulás és a hazaérkezés napját.';
  $('#tf-description-count').textContent = String(f.description.value.length);
}

function validateTripData(d) {
  const errors = {};
  const start = parseDate(d.startDate), end = parseDate(d.endDate);
  if (!String(d.name || '').trim()) errors.name = 'Adj nevet az utazásnak.';
  else if (d.name.trim().length < 3) errors.name = 'A név legalább 3 karakter legyen.';
  if (!String(d.destination || '').trim()) errors.destination = 'Add meg az úti célt.';
  if (!start) errors.startDate = 'Add meg az indulás dátumát.';
  if (!end) errors.endDate = 'Add meg a hazautazás dátumát.';
  if (start && end && end < start) errors.endDate = 'A hazautazás nem lehet korábban, mint az indulás.';
  if (start && end && diffDays(start, end) > 60) errors.endDate = 'A prototípus legfeljebb 60 napos utazást kezel.';
  const travelers = Number(d.travelers);
  if (!Number.isInteger(travelers) || travelers < 1 || travelers > 20) errors.travelers = 'Az utazók száma 1 és 20 között lehet.';
  const budget = parseAmount(d.budget);
  if (budget === null) errors.budget = 'Add meg a tervezett költségkeretet.';
  else if (Number.isNaN(budget) || budget < 0) errors.budget = 'A keret nem lehet negatív szám.';
  return errors;
}

function handleTripFormSubmit(e) {
  e.preventDefault();
  const form = e.currentTarget;
  const d = readForm(form);
  if (showErrors(form, validateTripData(d))) return;
  const dest = findDestination(d.destination);
  const values = {
    name: d.name.trim(),
    destination: d.destination.trim(),
    country: dest ? dest.country : '',
    destKey: dest ? dest.key : null,
    type: TRIP_TYPES[d.type] ? d.type : 'city',
    startDate: d.startDate,
    endDate: d.endDate,
    travelers: Number(d.travelers),
    budget: parseAmount(d.budget),
    currency: CURRENCIES[d.currency] ? d.currency : 'EUR',
    description: d.description.trim(),
  };
  const editId = form.dataset.key !== 'new' ? form.dataset.key : null;
  if (editId) {
    const trip = getTrip(editId);
    if (!values.country) values.country = trip.destination === values.destination ? trip.country : '';
    Object.assign(trip, values);
    const days = tripDayCount(trip);
    let moved = 0;
    trip.activities.forEach((a) => { if (a.day > days) { a.day = days; moved++; } });
    form.dataset.key = '';
    saveState();
    navigate(`trip/${trip.id}`);
    toast(moved ? `Változtatások mentve. ${moved} program az utolsó napra került.` : 'Változtatások mentve.');
  } else {
    const trip = {
      id: uid('trip'), ...values, notes: '', favorite: false, source: 'manual', createdAt: todayISO(),
      dayTitles: {}, activities: [], expenses: [], stays: [], transports: [], packing: [], shared: [],
    };
    state.trips.push(trip);
    form.dataset.key = '';
    saveState();
    navigate(`trip/${trip.id}/itinerary`);
    toast(`Elkészült az utazás: ${trip.name}. Most add hozzá az első programokat.`);
  }
}

/* 8.4 Utazás részletes oldala */
function renderTripDetail(params) {
  const trip = getTrip(params.id);
  if (!trip) return;
  const tab = DETAIL_TABS[params.tab] ? params.tab : 'overview';
  renderTripHero(trip);
  $$('#td-tabs .tab').forEach((t) => {
    const active = t.dataset.tab === tab;
    t.classList.toggle('is-active', active);
    t.setAttribute('aria-selected', String(active));
    t.tabIndex = active ? 0 : -1;
  });
  const panel = $('#td-panel');
  panel.setAttribute('aria-label', DETAIL_TABS[tab]);
  panel.replaceChildren();
  ({
    overview: renderOverviewTab,
    itinerary: renderItineraryTab,
    logistics: renderLogisticsTab,
    budget: (t, p) => renderBudgetManager(p, t),
    map: (t, p) => renderMap(p, t),
    packing: renderPackingTab,
  })[tab](trip, panel);
}

function renderTripHero(trip) {
  const days = tripDayCount(trip);
  const spent = tripSpent(trip);
  const menuId = 'trip-menu';
  $('#td-hero').replaceChildren(el('div', { class: 'trip-hero' },
    tripMedia(trip, '', 1800, true),
    postmarkEl(trip.destination.slice(0, 16), String(parseDate(trip.startDate).getFullYear()), `${days} nap`, 'postmark--light trip-hero__postmark'),
    el('div', { class: 'trip-hero__content' },
      el('div', { class: 'trip-hero__top' },
        el('button', { type: 'button', class: 'trip-hero__back', 'data-action': 'go', 'data-to': 'trips' }, icon('arrow-left', 'icon icon--sm'), 'Utazásaim'),
        el('div', { class: 'trip-hero__actions' },
          el('button', { type: 'button', class: 'btn btn--light btn--sm', 'data-action': 'edit-trip', 'data-id': trip.id }, icon('edit', 'icon icon--sm'), 'Szerkesztés'),
          el('button', { type: 'button', class: 'icon-btn icon-btn--photo has-tip', 'data-action': 'share-trip', 'data-id': trip.id, 'aria-label': 'Megosztás', 'data-tip': 'Megosztás' }, icon('share')),
          el('div', { class: 'menu-wrap' },
            el('button', { type: 'button', class: 'icon-btn icon-btn--photo', 'data-action': 'toggle-menu', 'data-menu': menuId, 'aria-haspopup': 'true', 'aria-expanded': 'false', 'aria-label': 'További műveletek' }, icon('more')),
            el('div', { class: 'dropdown', id: menuId, role: 'menu', hidden: true },
              el('button', { type: 'button', class: 'dropdown__item', role: 'menuitem', 'data-action': 'print-trip', 'data-id': trip.id }, icon('printer'), 'Nyomtatási nézet, PDF'),
              el('button', { type: 'button', class: 'dropdown__item', role: 'menuitem', 'data-action': 'toggle-trip-fav', 'data-id': trip.id }, icon('star'), trip.favorite ? 'Eltávolítás a kedvencek közül' : 'Megjelölés kedvencként'),
              el('button', { type: 'button', class: 'dropdown__item', role: 'menuitem', 'data-action': 'duplicate-trip', 'data-id': trip.id }, icon('copy'), 'Utazás másolása'),
              el('div', { class: 'dropdown__sep' }),
              el('button', { type: 'button', class: 'dropdown__item dropdown__item--danger', role: 'menuitem', 'data-action': 'delete-trip', 'data-id': trip.id }, icon('trash'), 'Utazás törlése'))))),
      el('div', { class: 'trip-hero__bottom' },
        el('div', {},
          statusChip(trip, 'status--on-photo'),
          el('h1', { class: 'trip-hero__title', style: 'margin-top:10px', text: trip.name }),
          el('p', { class: 'trip-hero__dest' }, icon('pin'), [trip.destination, trip.country].filter(Boolean).join(', ')),
          el('div', { class: 'trip-hero__facts' },
            el('span', { class: 'chip chip--photo' }, icon('calendar'), formatDateRange(trip.startDate, trip.endDate)),
            el('span', { class: 'chip chip--photo' }, icon('clock'), `${days} nap`),
            el('span', { class: 'chip chip--photo' }, icon('users'), `${trip.travelers} fő`),
            trip.source === 'ai' ? el('span', { class: 'chip chip--photo' }, icon('sparkle'), 'AI-val tervezve') : null)),
        el('div', { class: 'trip-hero__budget' },
          el('div', { class: 'trip-hero__budget-label', text: 'Költségkeret' }),
          el('div', { class: 'trip-hero__budget-value', text: formatMoney(trip.budget, trip.currency) }),
          el('div', { class: 'feature-trip__days-label', text: `${formatMoney(spent, trip.currency)} rögzítve` }))))));
}

function renderOverviewTab(trip, panel) {
  const days = tripDayCount(trip);
  const status = tripStatus(trip);
  const journeys = trip.transports.filter((t) => t.scope === 'journey').sort((a, b) => String(a.depart).localeCompare(String(b.depart)));
  const stay = trip.stays[0];

  const about = el('section', { class: 'card' },
    el('h2', { class: 'section-title', text: 'Az utazásról' }),
    el('p', { class: `description${trip.description ? '' : ' is-empty'}`, style: 'margin-top:10px', text: trip.description || 'Még nincs leírás. A Szerkesztés gombbal hozzáadhatsz egy rövid megjegyzést.' }),
    el('dl', { class: 'facts' },
      ...[
        ['calendar', 'Időpont', formatDateRange(trip.startDate, trip.endDate)],
        ['clock', 'Időtartam', `${days} nap, ${days - 1} éj`],
        ['users', 'Utazók', `${trip.travelers} fő`],
        ['compass', 'Típus', TRIP_TYPES[trip.type]],
        ['wallet', 'Keret', formatMoney(trip.budget, trip.currency)],
        ['sparkle', 'Forrás', trip.source === 'ai' ? 'AI-útitervgenerátor' : 'Saját tervezés'],
      ].map(([ic, k, v]) => el('div', {}, el('dt', {}, icon(ic), k), el('dd', { text: v })))));

  const infoItem = (ic, title, sub, tab, cls = '') => el('li', { class: `info-item ${cls}`.trim() },
    el('span', { class: 'info-item__icon' }, icon(ic)),
    el('div', {}, el('p', { class: 'info-item__title', text: title }), el('p', { class: 'info-item__sub', text: sub })),
    el('a', { class: 'link-arrow', href: `#/trip/${trip.id}/${tab}` }, 'Részletek'));
  const firstJourney = journeys[0], lastJourney = journeys.length > 1 ? journeys[journeys.length - 1] : null;
  const notesExcerpt = trip.notes ? trip.notes.split('\n').filter(Boolean).slice(0, 2).join(' · ') : 'Nincs megjegyzés.';
  const info = el('section', { class: 'card' },
    el('h2', { class: 'section-title', text: 'Fontos információk' }),
    el('ul', { class: 'info-list', style: 'margin-top:8px' },
      infoItem('bed', stay ? stay.name : 'Szállás: még nincs megadva', stay ? `${formatShortDate(stay.checkIn)} → ${formatShortDate(stay.checkOut)}${stay.ref ? ` · ${stay.ref}` : ''}` : 'Add hozzá a foglalás adatait.', 'logistics'),
      infoItem(firstJourney ? (TRANSPORT_TYPES[firstJourney.type] || TRANSPORT_TYPES.flight).icon : 'plane', firstJourney ? `Odaút: ${firstJourney.from} → ${firstJourney.to}` : 'Odajutás: még nincs megadva', firstJourney ? `${formatDateTime(firstJourney.depart)}${firstJourney.ref ? ` · ${firstJourney.ref}` : ''}` : 'Repülő, vonat vagy autó adatai.', 'logistics'),
      lastJourney ? infoItem((TRANSPORT_TYPES[lastJourney.type] || TRANSPORT_TYPES.flight).icon, `Hazaút: ${lastJourney.from} → ${lastJourney.to}`, `${formatDateTime(lastJourney.depart)}${lastJourney.ref ? ` · ${lastJourney.ref}` : ''}`, 'logistics') : null,
      infoItem(trip.notes ? 'alert' : 'note', 'Fontos megjegyzések', notesExcerpt, 'logistics', trip.notes ? 'info-item--alert' : '')));

  /* Napi program: ugyanaz az idővonal, mint a Napi útiterv fülön, csak szerkesztőgombok nélkül */
  const showDay = status === 'ongoing' ? currentDayIndex(trip) : 1;
  const items = sortedDayItems(trip, showDay);
  const next = el('section', { class: 'panel' },
    el('header', { class: 'panel__head' },
      el('h2', { class: 'panel__title', text: status === 'ongoing' ? 'Mai programok' : status === 'completed' ? 'Az első nap programjai' : 'Az első nap programjai' }),
      el('a', { class: 'link-arrow', href: `#/trip/${trip.id}/itinerary` }, 'Teljes útiterv', icon('arrow-right', 'icon icon--sm'))),
    el('p', { class: 'next-day', text: dayLabel(trip, showDay) }),
    items.length
      ? el('div', { style: 'margin-top:14px' }, renderTimeline(trip, showDay, 'trip', { readonly: true }))
      : el('p', { class: 'empty__text', style: 'margin-top:10px', text: 'Erre a napra még nincs program.' }));

  const spent = tripSpent(trip);
  const remaining = trip.budget - spent;
  const money = el('section', { class: 'panel' },
    el('header', { class: 'panel__head' },
      el('h2', { class: 'panel__title', text: 'Költségek' }),
      el('a', { class: 'link-arrow', href: `#/trip/${trip.id}/budget` }, 'Kiadások', icon('arrow-right', 'icon icon--sm'))),
    el('div', { class: 'budget-row__head' },
      el('span', { class: 'budget-row__nums' }, el('strong', { text: formatMoney(spent, trip.currency) }), ` / ${formatMoney(trip.budget, trip.currency)}`)),
    budgetBar(spent, trip.budget, 'bar--lg'),
    el('div', { class: 'budget-row__foot' },
      el('span', { text: `${trip.expenses.length} rögzített tétel` }),
      remaining < 0 ? el('span', { class: 'is-over' }, icon('alert', 'icon icon--sm'), `Túllépés: ${formatMoney(-remaining, trip.currency)}`) : el('span', { text: `Fennmaradó: ${formatMoney(remaining, trip.currency)}` })));

  const people = [{ name: state.profile.name }, ...trip.shared];
  const companions = el('section', { class: 'panel' },
    el('header', { class: 'panel__head' }, el('h2', { class: 'panel__title', text: 'Útitársak' })),
    el('div', { class: 'people' },
      el('div', { class: 'people__stack' }, people.slice(0, 5).map((p, i) => el('span', { class: `avatar avatar--sm${i ? ' avatar--alt' : ''}`, title: p.name, text: initials(p.name) }))),
      el('span', { class: 'field-help', text: trip.shared.length ? `Te és még ${trip.shared.length} fő` : 'Csak te látod ezt az utazást' })),
    el('button', { type: 'button', class: 'btn btn--ghost btn--sm', style: 'margin-top:14px', 'data-action': 'share-trip', 'data-id': trip.id }, icon('share', 'icon icon--sm'), 'Megosztás'));

  panel.append(el('div', { class: 'two-col' },
    el('div', { class: 'stack' }, about, next),
    el('div', { class: 'stack' }, info, money, companions)));
}

function renderItineraryTab(trip, panel) {
  const days = tripDayCount(trip);
  let sel = ui.selectedDay[trip.id];
  if (sel === undefined) sel = tripStatus(trip) === 'ongoing' ? currentDayIndex(trip) : 1;
  sel = clamp(sel, 0, days);
  ui.selectedDay[trip.id] = sel;
  const todayIdx = tripStatus(trip) === 'ongoing' ? currentDayIndex(trip) : -1;

  const bar = el('div', { class: 'day-bar', role: 'tablist', 'aria-label': 'Napok' });
  for (let d = 1; d <= days; d++) {
    const date = addDays(parseDate(trip.startDate), d - 1);
    const count = trip.activities.filter((a) => a.day === d).length;
    bar.append(el('button', {
      type: 'button', role: 'tab', 'aria-selected': String(sel === d),
      class: `day-pill${sel === d ? ' is-active' : ''}${todayIdx === d ? ' is-today' : ''}`,
      'data-action': 'select-day', 'data-trip': trip.id, 'data-day': d,
    },
    el('span', { class: 'day-pill__label', text: todayIdx === d ? `${d}. nap · ma` : `${d}. nap` }),
    el('span', { class: 'day-pill__date', text: `${MONTHS_SHORT[date.getMonth()]} ${date.getDate()}.` }),
    el('span', { class: 'day-pill__count', text: `${WEEKDAYS[date.getDay()]} · ${count} program` })));
  }
  bar.append(el('button', {
    type: 'button', role: 'tab', 'aria-selected': String(sel === 0), class: `day-pill${sel === 0 ? ' is-active' : ''}`,
    'data-action': 'select-day', 'data-trip': trip.id, 'data-day': 0,
  }, el('span', { class: 'day-pill__label', text: 'Mind' }), el('span', { class: 'day-pill__date', text: 'Összes nap' }), el('span', { class: 'day-pill__count', text: `${trip.activities.length} program` })));

  const daysToShow = sel === 0 ? Array.from({ length: days }, (_, i) => i + 1) : [sel];
  const card = el('section', { class: 'card' }, daysToShow.map((d) => daySection(trip, d)));
  panel.append(el('div', { class: 'stack' },
    bar,
    card,
    el('p', { class: 'form-note' }, icon('info', 'icon icon--sm'), 'A programok sorrendjét a nyilakkal vagy húzással módosíthatod; az időpontok automatikusan követik az új sorrendet.')));
  afterTimelineRender();
}

function daySection(trip, day, ctx = 'trip') {
  const items = sortedDayItems(trip, day);
  const total = items.reduce((s, a) => s + a.duration, 0);
  const cost = items.reduce((s, a) => s + (Number(a.cost) || 0), 0);
  const title = trip.dayTitles && trip.dayTitles[day];
  return el('div', { class: 'day-section' },
    el('div', { class: 'day-head' },
      el('div', {},
        el('h2', { class: 'day-head__title' }, `${day}. nap`, title ? el('span', { text: ` · ${title}` }) : null),
        el('p', { class: 'day-head__date', text: formatDate(dayDateISO(trip, day), { weekday: true }) }),
        el('div', { class: 'day-head__stats' },
          el('span', { class: 'chip' }, icon('calendar'), `${items.length} program`),
          el('span', { class: 'chip' }, icon('clock'), formatDuration(total)),
          cost > 0 ? el('span', { class: 'chip' }, icon('wallet'), formatMoney(cost, trip.currency)) : null)),
      el('button', { type: 'button', class: 'btn btn--primary btn--sm', 'data-action': 'act-add', 'data-ctx': ctx, 'data-trip': trip.id, 'data-day': day }, icon('plus', 'icon icon--sm'), 'Program hozzáadása')),
    renderTimeline(trip, day, ctx));
}

function renderTimeline(trip, day, ctx, { compact = false, readonly = false } = {}) {
  const items = sortedDayItems(trip, day);
  if (!items.length) {
    return emptyState({
      iconName: 'calendar', title: 'Erre a napra még nincs program', text: 'Adj hozzá egy látnivalót, éttermet vagy egy kis pihenőt.', compact: true,
      action: { label: 'Program hozzáadása', icon: 'plus', attrs: { 'data-action': 'act-add', 'data-ctx': ctx, 'data-trip': trip.id, 'data-day': day } },
    });
  }
  const ol = el('ol', { class: `timeline${compact ? ' timeline--compact' : ''}`, 'aria-label': `${day}. nap programjai` });
  items.forEach((a, i) => ol.append(timelineItem(trip, a, i, items.length, ctx, readonly)));
  return ol;
}

function timelineItem(trip, a, index, count, ctx, readonly = false) {
  const cat = ACTIVITY_CATEGORIES[a.category] || ACTIVITY_CATEGORIES.sight;
  const base = { 'data-ctx': ctx, 'data-trip': trip.id, 'data-id': a.id };
  return el('li', readonly ? { class: 'tl-item' } : {
    class: `tl-item${ui.highlightId === a.id ? ' is-highlight' : ''}`, draggable: 'true',
    'data-drag-id': a.id, 'data-ctx': ctx, 'data-trip': trip.id, 'data-day': a.day,
  },
  el('div', { class: 'tl-item__time' },
    el('span', { class: 'tl-item__start', text: a.time }),
    el('span', { class: 'tl-item__end', text: `– ${endTime(a.time, a.duration)}` })),
  el('div', { class: 'tl-item__rail' }, el('span', { class: `tl-dot tl-dot--${a.category}`, title: cat.label }, icon(cat.icon))),
  el('div', { class: 'tl-card' },
    el('div', { class: 'tl-card__head' },
      el('p', { class: 'tl-card__title', text: a.title }),
      readonly ? null : el('div', { class: 'tl-card__actions' },
        el('span', { class: 'icon-btn icon-btn--sm tl-card__grip', 'aria-hidden': 'true', title: 'Húzd az áthelyezéshez' }, icon('grip')),
        el('button', { type: 'button', class: 'icon-btn icon-btn--sm', 'data-action': 'act-up', ...base, disabled: index === 0, 'aria-label': `${a.title} feljebb mozgatása` }, icon('chevron-up')),
        el('button', { type: 'button', class: 'icon-btn icon-btn--sm', 'data-action': 'act-down', ...base, disabled: index === count - 1, 'aria-label': `${a.title} lejjebb mozgatása` }, icon('chevron-down')),
        el('button', { type: 'button', class: 'icon-btn icon-btn--sm', 'data-action': 'act-edit', ...base, 'aria-label': `${a.title} szerkesztése` }, icon('edit')),
        el('button', { type: 'button', class: 'icon-btn icon-btn--sm icon-btn--danger', 'data-action': 'act-delete', ...base, 'aria-label': `${a.title} törlése` }, icon('trash')))),
    el('div', { class: 'tl-card__meta' },
      el('span', {}, icon('pin'), a.location),
      el('span', {}, icon('clock'), formatDuration(a.duration)),
      a.cost > 0 ? el('span', {}, icon('wallet'), formatMoney(a.cost, trip.currency)) : null,
      catChip(a.category)),
    a.note ? el('p', { class: 'note-alert tl-card__note' }, icon('alert'), a.note) : null));
}

function afterTimelineRender() {
  if (!ui.highlightId) return;
  const node = $('.tl-item.is-highlight');
  if (node) node.scrollIntoView({ block: 'center', behavior: prefersReducedMotion() ? 'auto' : 'smooth' });
  setTimeout(() => {
    ui.highlightId = null;
    $$('.tl-item.is-highlight').forEach((n) => n.classList.remove('is-highlight'));
  }, 1800);
}

/* ---------- 9. Programok, szállás, közlekedés, csomaglista ---------- */

/* Kontextus: a programok egy mentett utazáshoz vagy a generált piszkozathoz tartoznak. */
function resolveCtx(node) {
  if (node.dataset.ctx === 'draft') return ui.genDraft ? { trip: ui.genDraft.trip, draft: true } : null;
  const trip = getTrip(node.dataset.trip);
  return trip ? { trip, draft: false } : null;
}
function afterCtxChange(ctx) {
  if (ctx.draft) renderGenResult();
  else commit();
}

function openActivityDialog(ctx, activity = null, day = 1) {
  const t = ctx.trip;
  const form = $('#activity-form');
  form.reset();
  clearErrors(form);
  const days = tripDayCount(t);
  fillSelect(form.elements.day, Array.from({ length: days }, (_, i) => [String(i + 1), dayLabel(t, i + 1)]));
  $('#af-currency-label').textContent = t.currency;
  $('#dlg-activity-title').textContent = activity ? 'Program szerkesztése' : 'Új program';

  const targetDay = activity ? activity.day : clamp(day || 1, 1, days);
  let defaultTime = '09:00';
  const last = sortedDayItems(t, targetDay).pop();
  if (last) defaultTime = minutesToTime(Math.min(22 * 60, Math.ceil((timeToMinutes(last.time) + last.duration + 15) / 15) * 15));
  const v = activity || { title: '', location: '', time: defaultTime, duration: 90, category: 'sight', cost: '', note: '' };
  form.elements.title.value = v.title;
  form.elements.location.value = v.location;
  form.elements.day.value = String(targetDay);
  form.elements.time.value = v.time;
  if (!DURATIONS.includes(Number(v.duration))) {
    form.elements.duration.append(el('option', { value: String(v.duration), text: formatDuration(v.duration) }));
  }
  form.elements.duration.value = String(v.duration);
  form.elements.category.value = v.category;
  form.elements.cost.value = v.cost ? v.cost : '';
  form.elements.note.value = v.note || '';

  form.onsubmit = (e) => {
    e.preventDefault();
    const d = readForm(form);
    const errors = {};
    if (!d.title.trim()) errors.title = 'Add meg a program nevét.';
    if (!d.location.trim()) errors.location = 'Add meg a helyszínt (a térképnézethez is kell).';
    if (!/^\d{2}:\d{2}$/.test(d.time)) errors.time = 'Adj meg egy kezdési időt.';
    const cost = parseAmount(d.cost);
    if (cost !== null && (Number.isNaN(cost) || cost < 0)) errors.cost = 'A költség nem lehet negatív.';
    if (showErrors(form, errors)) return;
    const payload = {
      title: d.title.trim(), location: d.location.trim(), day: Number(d.day), time: d.time,
      duration: Number(d.duration) || 60, category: ACTIVITY_CATEGORIES[d.category] ? d.category : 'sight',
      cost: cost || 0, note: d.note.trim(),
    };
    let target = activity;
    if (activity) Object.assign(activity, payload);
    else { target = { id: uid('act'), order: 999, ...payload }; t.activities.push(target); }
    closeDialog('dlg-activity');
    ui.highlightId = target.id;
    if (!ctx.draft && ui.selectedDay[t.id] !== 0) ui.selectedDay[t.id] = payload.day;
    afterCtxChange(ctx);
    toast(activity ? 'A program módosult.' : `Program hozzáadva: ${payload.day}. nap, ${payload.time}.`);
  };
  openDialog('dlg-activity');
}

/** Áthelyezés a napon belül: a sorrend változik, az idősávok a helyükön maradnak. */
function moveActivity(trip, id, toIndex) {
  const a = trip.activities.find((x) => x.id === id);
  if (!a) return false;
  const items = sortedDayItems(trip, a.day);
  const slots = items.map((x) => x.time);
  const from = items.indexOf(a);
  toIndex = clamp(toIndex, 0, items.length - 1);
  if (from === toIndex) return false;
  items.splice(from, 1);
  items.splice(toIndex, 0, a);
  items.forEach((x, i) => { x.time = slots[i]; x.order = i; });
  return true;
}

function deleteActivity(ctx, id) {
  const list = ctx.trip.activities;
  const idx = list.findIndex((a) => a.id === id);
  if (idx < 0) return;
  const [removed] = list.splice(idx, 1);
  afterCtxChange(ctx);
  toast(`Törölve: ${removed.title}`, 'success', {
    actionLabel: 'Visszavonás',
    onAction: () => { list.splice(idx, 0, removed); afterCtxChange(ctx); },
  });
}

/* Szállás és közlekedés */
function renderLogisticsTab(trip, panel) {
  const stays = trip.stays.slice().sort((a, b) => String(a.checkIn).localeCompare(String(b.checkIn)));
  const journeys = trip.transports.filter((t) => t.scope !== 'local').sort((a, b) => String(a.depart).localeCompare(String(b.depart)));
  const locals = trip.transports.filter((t) => t.scope === 'local').sort((a, b) => String(a.depart).localeCompare(String(b.depart)));
  const head = (title, action, label) => el('header', { class: 'panel__head' },
    el('h2', { class: 'panel__title', text: title }),
    el('button', { type: 'button', class: 'btn btn--secondary btn--sm', 'data-action': action, 'data-trip': trip.id }, icon('plus', 'icon icon--sm'), label));

  const stayPanel = el('section', { class: 'panel' }, head('Szállás', 'stay-add', 'Szállás'),
    stays.length ? el('div', { class: 'item-list' }, stays.map((s) => stayCard(trip, s)))
      : emptyState({ iconName: 'bed', title: 'Még nincs szállás megadva', text: 'Rögzítsd a foglalás adatait, hogy minden egy helyen legyen.', compact: true }));
  const journeyPanel = el('section', { class: 'panel' }, head('Odajutás és hazaút', 'transport-add', 'Közlekedés'),
    journeys.length ? el('div', { class: 'item-list' }, journeys.map((t) => ticketCard(trip, t)))
      : emptyState({ iconName: 'plane', title: 'Még nincs járat vagy vonat', text: 'Add meg, hogyan jutsz el az úti célra és haza.', compact: true }));
  const localPanel = el('section', { class: 'panel' }, head('Helyi közlekedés', 'transport-add-local', 'Helyi közlekedés'),
    locals.length ? el('div', { class: 'item-list' }, locals.map((t) => ticketCard(trip, t)))
      : emptyState({ iconName: 'bus', title: 'Nincs helyi közlekedés rögzítve', text: 'Bérletek, transzferek, autóbérlés.', compact: true }));
  const notes = el('section', { class: 'panel panel--alert notes-area' },
    el('header', { class: 'panel__head' }, el('h2', { class: 'panel__title' }, icon('alert'), 'Fontos megjegyzések')),
    el('label', { class: 'visually-hidden', for: 'trip-notes', text: 'Fontos megjegyzések' }),
    el('textarea', { id: 'trip-notes', rows: '5', maxlength: '1200', placeholder: 'Nyitvatartások, öltözködési szabályok, vészhelyzeti számok…' }),
    el('div', { class: 'button-row' }, el('button', { type: 'button', class: 'btn btn--primary btn--sm', 'data-action': 'save-notes', 'data-trip': trip.id }, 'Megjegyzések mentése')));
  $('textarea', notes).value = trip.notes || '';

  // Ha valamelyik közlekedési oszlopban 2-nél több tétel van, a jegyzetek a rövidebb oszlop alá kerülnek,
  // különben teljes szélességben az utolsó sorba.
  const journeyCol = el('div', { class: 'stack' }, journeyPanel);
  const localCol = el('div', { class: 'stack' }, localPanel);
  const notesInColumn = Math.max(journeys.length, locals.length) > 2;
  if (notesInColumn) (journeys.length <= locals.length ? journeyCol : localCol).append(notes);
  panel.append(el('div', { class: 'logistics-grid' },
    stayPanel,
    el('div', { class: 'logistics-grid__cols' }, journeyCol, localCol),
    notesInColumn ? null : notes));
}

/* Illusztrációs szállásfotók; a szállás azonosítója alapján mindig ugyanazt kapja */
const STAY_IMAGES = ['1631049307264-da0ec9d70304', '1590490360182-c33d57733427', '1582719478250-c89cae4dc85b', '1611892440504-42a792e24d32', '1618773928121-c32242e63f39'];
function stayImage(s) {
  const sum = [...String(s.id)].reduce((h, ch) => h + ch.charCodeAt(0), 0);
  return STAY_IMAGES[sum % STAY_IMAGES.length];
}

function stayCard(trip, s) {
  const nights = parseDate(s.checkIn) && parseDate(s.checkOut) ? diffDays(parseDate(s.checkIn), parseDate(s.checkOut)) : 0;
  return el('article', { class: 'stay-card' },
    mediaEl({ imgId: stayImage(s), label: s.name, alt: `${s.name}: szobafotó (illusztráció)` }, 'stay-card__media', 900),
    el('div', { class: 'stay-card__body' },
      el('p', { class: 'stay-card__name', text: s.name }),
      s.address ? el('p', { class: 'stay-card__address' }, icon('pin'), s.address) : null,
      el('p', { class: 'stay-card__dates' }, formatShortDate(s.checkIn), icon('arrow-right'), formatShortDate(s.checkOut), el('span', { class: 'chip', text: `${nights} éj` })),
      el('div', { class: 'stay-card__extra' },
        s.ref ? el('span', { class: 'chip chip--mono' }, icon('ticket'), s.ref) : null,
        s.price ? el('span', { class: 'chip chip--primary' }, icon('wallet'), formatMoney(s.price, trip.currency)) : null),
      s.notes ? el('p', { class: 'stay-card__notes', text: s.notes }) : null),
    el('div', { class: 'item-actions' },
      el('button', { type: 'button', class: 'icon-btn icon-btn--sm', 'data-action': 'stay-edit', 'data-trip': trip.id, 'data-id': s.id, 'aria-label': `${s.name} szerkesztése` }, icon('edit')),
      el('button', { type: 'button', class: 'icon-btn icon-btn--sm icon-btn--danger', 'data-action': 'stay-delete', 'data-trip': trip.id, 'data-id': s.id, 'aria-label': `${s.name} törlése` }, icon('trash'))));
}

function placeCode(place) {
  const m = /\(([A-Z]{3})\)/.exec(place || '');
  if (m) return m[1];
  return normalize(place).replace(/[^a-z]/g, '').slice(0, 3).toUpperCase() || '—';
}
function ticketCard(trip, t) {
  const type = TRANSPORT_TYPES[t.type] || TRANSPORT_TYPES.flight;
  const field = (k, v) => el('div', { class: 'ticket__field' }, el('dt', { text: k }), el('dd', { text: v }));
  return el('article', { class: 'ticket' },
    el('div', { class: 'ticket__main' },
      el('div', { class: 'ticket__top' },
        el('span', { class: 'ticket__type' }, icon(type.icon), type.label),
        t.scope === 'local' ? el('span', { class: 'chip', text: 'Helyi' }) : null),
      el('div', { class: 'ticket__route' },
        el('div', { class: 'ticket__end' },
          el('div', { class: 'ticket__code', text: placeCode(t.from) }),
          el('div', { class: 'ticket__place', text: t.from, title: t.from }),
          el('div', { class: 'ticket__time', text: formatDateTime(t.depart) })),
        el('div', { class: 'ticket__path' }, icon(type.icon)),
        el('div', { class: 'ticket__end ticket__end--to' },
          el('div', { class: 'ticket__code', text: placeCode(t.to) }),
          el('div', { class: 'ticket__place', text: t.to, title: t.to }),
          el('div', { class: 'ticket__time', text: t.arrive ? formatDateTime(t.arrive) : '–' }))),
      t.notes ? el('p', { class: 'ticket__notes', text: t.notes }) : null),
    el('dl', { class: 'ticket__stub' },
      field('Foglalás', t.ref || '–'),
      field('Költség', t.cost ? formatMoney(t.cost, trip.currency) : '–'),
      el('div', { class: 'ticket__barcode', 'aria-hidden': 'true' }),
      el('div', { class: 'ticket__stub-actions' },
        el('button', { type: 'button', class: 'icon-btn icon-btn--sm', 'data-action': 'transport-edit', 'data-trip': trip.id, 'data-id': t.id, 'aria-label': 'Közlekedés szerkesztése' }, icon('edit')),
        el('button', { type: 'button', class: 'icon-btn icon-btn--sm icon-btn--danger', 'data-action': 'transport-delete', 'data-trip': trip.id, 'data-id': t.id, 'aria-label': 'Közlekedés törlése' }, icon('trash')))));
}

function openStayDialog(trip, stay = null) {
  const form = $('#stay-form');
  form.reset();
  clearErrors(form);
  $('#dlg-stay-title').textContent = stay ? 'Szállás szerkesztése' : 'Szállás hozzáadása';
  $$('[data-currency-label]', form).forEach((n) => { n.textContent = trip.currency; });
  $('#sf-expense-row').hidden = !!stay;
  const v = stay || { name: '', address: '', checkIn: trip.startDate, checkOut: trip.endDate, ref: '', price: '', notes: '' };
  ['name', 'address', 'checkIn', 'checkOut', 'ref', 'notes'].forEach((k) => { form.elements[k].value = v[k] || ''; });
  form.elements.price.value = v.price || '';
  form.onsubmit = (e) => {
    e.preventDefault();
    const d = readForm(form);
    const errors = {};
    const a = parseDate(d.checkIn), b = parseDate(d.checkOut);
    if (!d.name.trim()) errors.name = 'Add meg a szállás nevét.';
    if (!a) errors.checkIn = 'Add meg a bejelentkezés napját.';
    if (!b) errors.checkOut = 'Add meg a kijelentkezés napját.';
    if (a && b && b <= a) errors.checkOut = 'A kijelentkezés a bejelentkezés utáni napon vagy később lehet.';
    const price = parseAmount(d.price);
    if (price !== null && (Number.isNaN(price) || price < 0)) errors.price = 'Az ár nem lehet negatív.';
    if (showErrors(form, errors)) return;
    const payload = { name: d.name.trim(), address: d.address.trim(), checkIn: d.checkIn, checkOut: d.checkOut, ref: d.ref.trim(), price: price || 0, notes: d.notes.trim() };
    if (stay) Object.assign(stay, payload);
    else {
      trip.stays.push({ id: uid('stay'), ...payload });
      if (d.addExpense && payload.price > 0) {
        trip.expenses.push(exp(`Szállás: ${payload.name}`, 'stay', payload.price, todayISO(), payload.ref ? `Foglalás: ${payload.ref}` : ''));
      }
    }
    closeDialog('dlg-stay');
    commit();
    toast(stay ? 'A szállás adatai frissültek.' : (d.addExpense && payload.price > 0 ? 'Szállás mentve, az ár bekerült a kiadások közé.' : 'Szállás mentve.'));
  };
  openDialog('dlg-stay');
}

function openTransportDialog(trip, item = null, scope = 'journey') {
  const form = $('#transport-form');
  form.reset();
  clearErrors(form);
  $('#dlg-transport-title').textContent = item ? 'Közlekedés szerkesztése' : 'Közlekedés hozzáadása';
  $$('[data-currency-label]', form).forEach((n) => { n.textContent = trip.currency; });
  $('#trf-expense-row').hidden = !!item;
  const v = item || {
    type: scope === 'local' ? 'local' : 'flight', scope, from: scope === 'local' ? '' : `${state.profile.homeCity || 'Budapest'}`, to: scope === 'local' ? '' : trip.destination,
    depart: `${trip.startDate}T09:00`, arrive: '', ref: '', cost: '', notes: '',
  };
  ['type', 'scope', 'from', 'to', 'depart', 'arrive', 'ref', 'notes'].forEach((k) => { form.elements[k].value = v[k] || ''; });
  form.elements.cost.value = v.cost || '';
  form.onsubmit = (e) => {
    e.preventDefault();
    const d = readForm(form);
    const errors = {};
    if (!d.from.trim()) errors.from = 'Add meg az indulási helyet.';
    if (!d.to.trim()) errors.to = 'Add meg az érkezési helyet.';
    if (!d.depart) errors.depart = 'Add meg az indulás idejét.';
    if (d.depart && d.arrive && d.arrive < d.depart) errors.arrive = 'Az érkezés nem lehet korábban az indulásnál.';
    const cost = parseAmount(d.cost);
    if (cost !== null && (Number.isNaN(cost) || cost < 0)) errors.cost = 'A költség nem lehet negatív.';
    if (showErrors(form, errors)) return;
    const payload = {
      type: TRANSPORT_TYPES[d.type] ? d.type : 'flight', scope: d.scope === 'local' ? 'local' : 'journey',
      from: d.from.trim(), to: d.to.trim(), depart: d.depart, arrive: d.arrive, ref: d.ref.trim(), cost: cost || 0, notes: d.notes.trim(),
    };
    if (item) Object.assign(item, payload);
    else {
      trip.transports.push({ id: uid('tr'), ...payload });
      if (d.addExpense && payload.cost > 0) {
        trip.expenses.push(exp(`${TRANSPORT_TYPES[payload.type].label}: ${payload.from} – ${payload.to}`, 'transport', payload.cost, todayISO(), payload.ref));
      }
    }
    closeDialog('dlg-transport');
    commit();
    toast(item ? 'A közlekedési adatok frissültek.' : 'Közlekedés mentve.');
  };
  openDialog('dlg-transport');
}

function removeWithUndo(list, id, label) {
  const idx = list.findIndex((x) => x.id === id);
  if (idx < 0) return;
  const [removed] = list.splice(idx, 1);
  commit();
  toast(`Törölve: ${label(removed)}`, 'success', {
    actionLabel: 'Visszavonás',
    onAction: () => { list.splice(idx, 0, removed); commit(); },
  });
}

/* Csomaglista */
function renderPackingTab(trip, panel) {
  const total = trip.packing.length;
  const done = trip.packing.filter((p) => p.done).length;
  const head = el('section', { class: 'card' },
    el('div', { class: 'packing-head' },
      el('div', { class: 'packing-progress' },
        el('div', { class: 'packing-progress__label' }, el('span', { text: 'Bepakolva' }), el('strong', { text: `${done} / ${total}` })),
        el('div', { class: 'bar bar--sage bar--lg' }, el('span', { class: 'bar__fill', style: `width:${total ? (done / total) * 100 : 0}%` }))),
      el('button', { type: 'button', class: 'btn btn--ai btn--sm', 'data-action': 'packing-suggest', 'data-trip': trip.id }, icon('sparkle', 'icon icon--sm'), 'Javaslatok AI-val')),
    el('form', { class: 'packing-add', id: 'packing-form', 'data-trip': trip.id, novalidate: true },
      el('label', { class: 'visually-hidden', for: 'pk-label', text: 'Új tétel' }),
      el('input', { id: 'pk-label', name: 'label', type: 'text', maxlength: '60', placeholder: 'Új tétel, pl. napszemüveg', autocomplete: 'off' }),
      el('label', { class: 'visually-hidden', for: 'pk-group', text: 'Csoport' }),
      (() => { const s = el('select', { id: 'pk-group', name: 'group' }); fillSelect(s, Object.entries(PACKING_GROUPS), 'other'); return s; })(),
      el('button', { type: 'submit', class: 'btn btn--primary' }, icon('plus', 'icon icon--sm'), 'Hozzáadás')));

  let body;
  if (!total) {
    body = emptyState({ iconName: 'checklist', title: 'Még üres a csomaglista', text: 'Adj hozzá tételeket, vagy kérj javaslatot az úti cél, az évszak és az utazás típusa alapján.', action: { label: 'Javaslatok AI-val', icon: 'sparkle', cls: 'btn--ai', attrs: { 'data-action': 'packing-suggest', 'data-trip': trip.id } } });
  } else {
    body = el('div', { class: 'packing-groups' }, Object.entries(PACKING_GROUPS).map(([key, label]) => {
      const items = trip.packing.filter((p) => p.group === key);
      if (!items.length) return null;
      return el('section', { class: 'panel' },
        el('h3', { class: 'packing-group__title' }, label, el('span', { text: `${items.filter((i) => i.done).length}/${items.length}` })),
        el('ul', { class: 'packing-list' }, items.map((p) => el('li', { class: `packing-item${p.done ? ' is-done' : ''}` },
          el('label', { class: 'check' },
            el('input', { type: 'checkbox', 'data-pack-id': p.id, 'data-trip': trip.id, checked: p.done }),
            el('span', { class: 'check__box', 'aria-hidden': 'true' }, icon('check')),
            el('span', {}, p.label, p.ai ? el('span', { class: 'packing-item__ai', text: 'AI' }) : null)),
          el('button', { type: 'button', class: 'icon-btn icon-btn--sm icon-btn--danger packing-item__delete', 'data-action': 'packing-delete', 'data-trip': trip.id, 'data-id': p.id, 'aria-label': `${p.label} törlése` }, icon('x'))))));
    }));
  }
  panel.append(el('div', { class: 'stack' }, head, body));
  if (ui.focusPackId) {
    const cb = panel.querySelector(`[data-pack-id="${ui.focusPackId}"]`);
    if (cb) cb.focus();
    ui.focusPackId = null;
  }
}

function suggestPacking(trip) {
  const items = [
    ['docs', 'Útlevél vagy személyi igazolvány'], ['docs', 'Utasbiztosítás adatai'], ['docs', 'Bankkártya és kevés készpénz'],
    ['tech', 'Telefontöltő'], ['tech', 'Powerbank'], ['toiletries', 'Fogkefe, fogkrém'], ['toiletries', 'Gyógyszerek, sebtapasz'],
  ];
  const month = parseDate(trip.startDate).getMonth();
  if ([11, 0, 1].includes(month)) items.push(['clothes', 'Meleg kabát'], ['clothes', 'Sapka, sál, kesztyű'], ['clothes', 'Aláöltözet']);
  else if ([5, 6, 7].includes(month)) items.push(['toiletries', 'Naptej (SPF 50)'], ['clothes', 'Napszemüveg és kalap'], ['clothes', 'Könnyű, szellős ruhák']);
  else items.push(['clothes', 'Réteges öltözet, vékony pulóver'], ['other', 'Összecsukható esernyő']);
  if (trip.type === 'beach') items.push(['clothes', 'Fürdőruha'], ['other', 'Strandtörölköző'], ['tech', 'Vízálló telefontok']);
  else if (trip.type === 'nature') items.push(['clothes', 'Túrabakancs'], ['clothes', 'Esőkabát'], ['other', 'Kulacs'], ['other', 'Kis hátizsák']);
  else items.push(['clothes', 'Kényelmes sétacipő'], ['other', 'Kulacs']);
  if (trip.country === 'Olaszország' && ['culture', 'city', 'romantic'].includes(trip.type)) items.push(['clothes', 'Vállat és térdet takaró ruha a templomokhoz']);
  if (trip.country === 'Svájc') items.push(['tech', 'Úti adapter (svájci J típusú aljzat)']);
  if (tripDayCount(trip) >= 6) items.push(['toiletries', 'Utazó mosószer']);
  if (trip.travelers >= 3) items.push(['other', 'Közös elsősegélycsomag']);
  const existing = new Set(trip.packing.map((p) => normalize(p.label)));
  return items.filter(([, label]) => !existing.has(normalize(label))).map(([group, label]) => ({ id: uid('pk'), label, group, done: false, ai: true }));
}

/* Megosztás */
function openShareDialog(trip) {
  ui.shareTripId = trip.id;
  $('#dlg-share-sub').textContent = trip.name;
  const form = $('#share-form');
  form.reset();
  clearErrors(form);
  $('#share-link-input').value = `https://itinera.app/megosztas/${trip.id}`;
  renderShareList(trip);
  openDialog('dlg-share');
}
function renderShareList(trip) {
  const roleText = { editor: 'Szerkesztheti', viewer: 'Megtekintheti' };
  $('#share-list').replaceChildren(
    el('li', { class: 'person' },
      el('span', { class: 'avatar', text: initials(state.profile.name) }),
      el('span', {}, el('span', { class: 'person__name', text: `${state.profile.name} (te)` }), el('span', { class: 'person__email', text: state.profile.email })),
      el('span', { class: 'person__role', text: 'Tulajdonos' }), el('span')),
    ...trip.shared.map((p) => el('li', { class: 'person' },
      el('span', { class: 'avatar avatar--alt', text: initials(p.name) }),
      el('span', {}, el('span', { class: 'person__name', text: p.name }), el('span', { class: 'person__email', text: p.email })),
      el('span', { class: 'person__role', text: roleText[p.role] || roleText.viewer }),
      el('button', { type: 'button', class: 'icon-btn icon-btn--sm icon-btn--danger', 'data-action': 'share-remove', 'data-email': p.email, 'aria-label': `${p.name} hozzáférésének visszavonása` }, icon('x')))));
}
function handleShareSubmit(e) {
  e.preventDefault();
  const form = e.currentTarget;
  const trip = getTrip(ui.shareTripId);
  if (!trip) return;
  const d = readForm(form);
  const email = d.email.trim().toLowerCase();
  const errors = {};
  if (!isValidEmail(email)) errors.email = 'Adj meg egy érvényes e-mail-címet.';
  else if (email === state.profile.email.toLowerCase()) errors.email = 'A saját címedet nem kell meghívnod.';
  else if (trip.shared.some((p) => p.email.toLowerCase() === email)) errors.email = 'Ez az útitárs már hozzáfér az utazáshoz.';
  if (showErrors(form, errors)) return;
  const local = email.split('@')[0].split(/[._-]+/).filter(Boolean).map(capitalize);
  trip.shared.push({ name: local.reverse().join(' ') || email, email, role: d.role === 'viewer' ? 'viewer' : 'editor' });
  form.reset();
  commit();
  renderShareList(trip);
  toast(`Meghívó elküldve: ${email} (szimuláció)`);
}

/* Nyomtatási nézet */
function buildPrintSheet(trip) {
  const sheet = $('#print-sheet');
  const days = tripDayCount(trip);
  const nodes = [
    el('div', { class: 'print-sheet__brand' }, el('span', { text: 'Itinera · Your journey, thoughtfully planned.' }), el('span', { text: `Készült: ${formatDate(todayISO())}` })),
    el('h1', { text: trip.name }),
    el('p', { class: 'print-sheet__meta', text: `${[trip.destination, trip.country].filter(Boolean).join(', ')} · ${formatDateRange(trip.startDate, trip.endDate)} · ${days} nap · ${trip.travelers} fő · keret: ${formatMoney(trip.budget, trip.currency)}` }),
    el('h2', { text: 'Napi útiterv' }),
  ];
  for (let d = 1; d <= days; d++) {
    const items = sortedDayItems(trip, d);
    nodes.push(el('h3', { text: `${dayLabel(trip, d)}${trip.dayTitles[d] ? ` – ${trip.dayTitles[d]}` : ''}` }));
    nodes.push(items.length
      ? el('div', { class: 'print-sheet__table-wrap' }, el('table', {},
        el('thead', {}, el('tr', {}, ['Idő', 'Program', 'Helyszín', 'Időtartam', 'Költség'].map((h) => el('th', { text: h })))),
        el('tbody', {}, items.map((a) => el('tr', {},
          el('td', { text: `${a.time}–${endTime(a.time, a.duration)}` }),
          el('td', {}, a.title, a.note ? el('div', { class: 'muted', text: a.note }) : null),
          el('td', { text: a.location }),
          el('td', { text: formatDuration(a.duration) }),
          el('td', { class: 'num', text: a.cost ? formatMoney(a.cost, trip.currency) : '–' }))))))
      : el('p', { class: 'muted', text: 'Nincs tervezett program.' }));
  }
  if (trip.stays.length) {
    nodes.push(el('h2', { text: 'Szállás' }));
    trip.stays.forEach((s) => nodes.push(el('p', {}, el('strong', { text: s.name }), ` · ${s.address || ''} · ${formatShortDate(s.checkIn)} → ${formatShortDate(s.checkOut)}${s.ref ? ` · foglalás: ${s.ref}` : ''}`)));
  }
  if (trip.transports.length) {
    nodes.push(el('h2', { text: 'Közlekedés' }));
    trip.transports.slice().sort((a, b) => String(a.depart).localeCompare(String(b.depart))).forEach((t) => nodes.push(el('p', { text: `${(TRANSPORT_TYPES[t.type] || TRANSPORT_TYPES.flight).label}: ${t.from} → ${t.to} · ${formatDateTime(t.depart)}${t.ref ? ` · ${t.ref}` : ''}` })));
  }
  const spent = tripSpent(trip);
  nodes.push(el('h2', { text: 'Költségvetés' }), el('p', { text: `Keret: ${formatMoney(trip.budget, trip.currency)} · Rögzített kiadás: ${formatMoney(spent, trip.currency)} · Fennmaradó: ${formatMoney(trip.budget - spent, trip.currency)}` }));
  if (trip.notes) nodes.push(el('h2', { text: 'Megjegyzések' }), el('p', { style: 'white-space:pre-line', text: trip.notes }));
  sheet.replaceChildren(...nodes);
}

/* Utazás műveletek */
async function deleteTrip(id) {
  const trip = getTrip(id);
  if (!trip) return;
  const ok = await confirmDialog({
    title: 'Törlöd az utazást?',
    message: `„${trip.name}” minden programja, kiadása és foglalási adata törlődik.`,
    confirmLabel: 'Utazás törlése',
  });
  if (!ok) return;
  const idx = state.trips.indexOf(trip);
  state.trips.splice(idx, 1);
  saveState();
  renderChrome();
  if ((ui.route.name === 'trip' || ui.route.name === 'trip-edit') && ui.route.params.id === id) navigate('trips');
  else renderCurrent();
  toast('Az utazás törölve.', 'success', {
    actionLabel: 'Visszavonás',
    onAction: () => { state.trips.splice(idx, 0, trip); commit(); toast('Az utazás visszaállítva.'); },
  });
}
function duplicateTrip(id) {
  const src = getTrip(id);
  if (!src) return;
  const copy = JSON.parse(JSON.stringify(src));
  copy.id = uid('trip');
  copy.name = `${src.name} (másolat)`;
  copy.favorite = false;
  copy.shared = [];
  copy.createdAt = todayISO();
  ['activities', 'expenses', 'stays', 'transports', 'packing'].forEach((k) => copy[k].forEach((x) => { x.id = uid(k.slice(0, 3)); }));
  state.trips.push(copy);
  saveState();
  navigate(`trip/${copy.id}`);
  toast('Elkészült a másolat. A dátumokat a Szerkesztés gombbal módosíthatod.');
}

/* ---------- 10. Költségvetés és térkép ---------- */
function renderBudgetManager(root, trip) {
  const cur = trip.currency;
  const spent = tripSpent(trip);
  const budget = trip.budget;
  const remaining = budget - spent;
  const pct = budget > 0 ? (spent / budget) * 100 : spent > 0 ? 100 : 0;
  const status = tripStatus(trip);
  const days = tripDayCount(trip);
  const daysLeft = status === 'upcoming' ? days : status === 'ongoing' ? days - currentDayIndex(trip) + 1 : 0;

  let remainingSub = 'Az utazás lezárult';
  if (remaining < 0) remainingSub = 'A keret túllépve';
  else if (daysLeft > 0) remainingSub = `≈ ${formatMoney(roundMoney(remaining / daysLeft, cur), cur)} naponta a hátralévő ${daysLeft} napra`;

  const figure = (ic, label, value, sub, negative) => el('div', { class: 'budget-figure' },
    el('p', { class: 'budget-figure__label' }, icon(ic, 'icon icon--sm'), label),
    el('p', { class: `budget-figure__value${negative ? ' is-negative' : ''}`, text: value }),
    el('p', { class: 'budget-figure__sub', text: sub }));

  const summary = el('section', { class: 'card budget-summary', 'aria-label': 'Összesítés' },
    doodle('coins', 'budget-summary__doodle'),
    el('div', { class: 'budget-figures' },
      figure('wallet', 'Teljes keret', formatMoney(budget, cur), `${trip.travelers} fő · ${days} nap · ${formatMoney(roundMoney(budget / trip.travelers, cur), cur)}/fő`),
      figure('chart', 'Rögzített kiadások', formatMoney(spent, cur), `${trip.expenses.length} tétel · a keret ${Math.round(pct)}%-a`),
      figure('check', remaining < 0 ? 'Túllépés' : 'Fennmaradó összeg', formatMoney(Math.abs(remaining), cur), remainingSub, remaining < 0)),
    el('div', { class: 'budget-meter' },
      budgetBar(spent, budget, 'bar--lg'),
      el('div', { class: 'budget-meter__labels' },
        el('span', {}, 'Elköltve: ', el('strong', { text: `${formatMoney(spent, cur)} (${Math.round(pct)}%)` })),
        el('span', {}, 'Keret: ', el('strong', { text: formatMoney(budget, cur) })))));

  let alert = null;
  if (remaining < 0) {
    alert = el('div', { class: 'notice notice--danger', role: 'status' }, icon('alert'),
      el('div', { style: 'flex:1' }, el('strong', { text: `A kiadások ${formatMoney(-remaining, cur)} összeggel meghaladják a keretet.` }),
        el('span', { text: 'Nézd át a legnagyobb tételeket, vagy emeld meg a keretet az utazás szerkesztésével.' })),
      el('button', { type: 'button', class: 'btn btn--ghost btn--sm', 'data-action': 'edit-trip', 'data-id': trip.id }, 'Keret módosítása'));
  } else if (pct >= 85) {
    alert = el('div', { class: 'notice notice--warning', role: 'status' }, icon('alert'),
      el('div', {}, el('strong', { text: `A keret ${Math.round(pct)}%-át már elköltötted.` }), el('span', { text: `Még ${formatMoney(remaining, cur)} marad.` })));
  }

  /* Kiadások listája */
  const filter = EXPENSE_CATEGORIES[ui.budgetFilter] ? ui.budgetFilter : 'all';
  const counts = {};
  trip.expenses.forEach((e) => { counts[e.category] = (counts[e.category] || 0) + 1; });
  const chips = el('div', { class: 'filter-chips', role: 'group', 'aria-label': 'Szűrés kategória szerint' },
    el('button', { type: 'button', class: `filter-chip${filter === 'all' ? ' is-active' : ''}`, 'data-action': 'budget-filter', 'data-filter': 'all', 'aria-pressed': String(filter === 'all') }, `Összes (${trip.expenses.length})`),
    ...Object.entries(EXPENSE_CATEGORIES).filter(([k]) => counts[k]).map(([k, c]) => el('button', {
      type: 'button', class: `filter-chip${filter === k ? ' is-active' : ''}`, 'data-action': 'budget-filter', 'data-filter': k, 'aria-pressed': String(filter === k),
    }, `${c.label} (${counts[k]})`)));
  const list = trip.expenses.filter((e) => filter === 'all' || e.category === filter)
    .sort((a, b) => b.date.localeCompare(a.date));
  const expensesPanel = el('section', { class: 'panel receipt' },
    el('header', { class: 'panel__head' },
      el('h2', { class: 'panel__title', text: 'Kiadások' }),
      el('button', { type: 'button', class: 'btn btn--primary btn--sm', 'data-action': 'expense-add', 'data-trip': trip.id }, icon('plus', 'icon icon--sm'), 'Új kiadás')),
    trip.expenses.length ? chips : null,
    list.length
      ? el('ul', { class: 'expense-list' }, list.map((e) => {
        const c = EXPENSE_CATEGORIES[e.category];
        return el('li', { class: 'expense-row' },
          el('span', { class: 'expense-row__date', text: formatShortDate(e.date) }),
          el('div', { class: 'expense-row__main' },
            el('p', { class: 'expense-row__title', text: e.title }),
            e.note ? el('p', { class: 'expense-row__note', text: e.note }) : null),
          el('span', { class: 'expense-row__cat' }, el('span', { class: 'chip' }, icon(c.icon), c.label)),
          el('span', { class: 'expense-row__amount', text: formatMoney(e.amount, cur) }),
          el('div', { class: 'expense-row__actions' },
            el('button', { type: 'button', class: 'icon-btn icon-btn--sm', 'data-action': 'expense-edit', 'data-trip': trip.id, 'data-id': e.id, 'aria-label': `${e.title} szerkesztése` }, icon('edit')),
            el('button', { type: 'button', class: 'icon-btn icon-btn--sm icon-btn--danger', 'data-action': 'expense-delete', 'data-trip': trip.id, 'data-id': e.id, 'aria-label': `${e.title} törlése` }, icon('trash'))));
      }))
      : emptyState({ iconName: 'wallet', title: 'Még nincs rögzített kiadás', text: 'Vedd fel a foglalásokat és a helyszíni költéseket, és a keret automatikusan frissül.', compact: true, action: { label: 'Első kiadás rögzítése', icon: 'plus', attrs: { 'data-action': 'expense-add', 'data-trip': trip.id } } }));

  /* Kategóriák szerinti bontás: egy skála, a rögzített összes kiadáshoz viszonyítva */
  const byCat = Object.keys(EXPENSE_CATEGORIES).map((k) => [k, trip.expenses.filter((e) => e.category === k).reduce((s, e) => s + e.amount, 0)]);
  const bars = el('div', { class: 'cat-bars' }, byCat.map(([k, amount]) => {
    const share = spent > 0 ? (amount / spent) * 100 : 0;
    const c = EXPENSE_CATEGORIES[k];
    return el('div', { class: `cat-bar${amount ? '' : ' is-empty'}`, title: `${c.label}: ${formatMoney(amount, cur)} (${Math.round(share)}%)` },
      el('div', { class: 'cat-bar__head' },
        el('span', { class: 'cat-bar__name' }, icon(c.icon), c.label),
        el('span', { class: 'cat-bar__value' }, el('strong', { text: formatMoney(amount, cur) }), ` · ${Math.round(share)}%`)),
      el('div', { class: 'bar' }, el('span', { class: 'bar__fill', style: `width:${share}%` })));
  }));
  const planned = trip.activities.reduce((s, a) => s + (Number(a.cost) || 0), 0);
  const catPanel = el('section', { class: 'panel' },
    el('header', { class: 'panel__head' }, el('h2', { class: 'panel__title', text: 'Kategóriák szerint' })),
    bars,
    planned > 0 ? el('div', { class: 'notice notice--info planned-note' }, icon('info'),
      el('div', {}, el('strong', { text: `A programokhoz tervezett költség: ${formatMoney(planned, cur)}` }),
        el('span', { text: 'Ez becslés a napi útitervből; kiadásként csak akkor számít, ha rögzíted.' }))) : null);

  root.replaceChildren(el('div', { class: 'stack' }, summary, alert, el('div', { class: 'budget-layout' }, expensesPanel, catPanel)));
}

function openExpenseDialog(trip, expense = null) {
  const form = $('#expense-form');
  form.reset();
  clearErrors(form);
  $('#dlg-expense-title').textContent = expense ? 'Kiadás szerkesztése' : 'Új kiadás';
  $('#ef-currency-label').textContent = trip.currency;
  const v = expense || { title: '', category: ui.budgetFilter !== 'all' && EXPENSE_CATEGORIES[ui.budgetFilter] ? ui.budgetFilter : 'food', amount: '', date: todayISO(), note: '' };
  form.elements.title.value = v.title;
  form.elements.category.value = v.category;
  form.elements.amount.value = v.amount;
  form.elements.date.value = v.date;
  form.elements.note.value = v.note || '';
  form.onsubmit = (e) => {
    e.preventDefault();
    const d = readForm(form);
    const errors = {};
    const amount = parseAmount(d.amount);
    if (!d.title.trim()) errors.title = 'Add meg, mire költöttél.';
    if (amount === null) errors.amount = 'Add meg az összeget.';
    else if (Number.isNaN(amount) || amount <= 0) errors.amount = 'Az összeg legyen nullánál nagyobb szám.';
    if (!parseDate(d.date)) errors.date = 'Adj meg egy dátumot.';
    if (showErrors(form, errors)) return;
    const payload = { title: d.title.trim(), category: EXPENSE_CATEGORIES[d.category] ? d.category : 'other', amount, date: d.date, note: d.note.trim() };
    const before = trip.budget - tripSpent(trip);
    if (expense) Object.assign(expense, payload);
    else trip.expenses.push({ id: uid('exp'), ...payload });
    closeDialog('dlg-expense');
    commit();
    const after = trip.budget - tripSpent(trip);
    if (before >= 0 && after < 0) toast(`Figyelem: a kiadásokkal túllépted a keretet ${formatMoney(-after, trip.currency)} összeggel.`, 'error');
    else toast(expense ? 'A kiadás módosult.' : `Kiadás rögzítve. Fennmaradó: ${formatMoney(after, trip.currency)}.`);
  };
  openDialog('dlg-expense');
}

/** Közös utazásválasztó a Költségvetés és a Térkép oldalhoz. */
function pickTrip(select, routeId, rememberKey) {
  const trips = state.trips.slice().sort((a, b) => a.startDate.localeCompare(b.startDate));
  const fallback = primaryTrip();
  let id = routeId && getTrip(routeId) ? routeId : (ui[rememberKey] && getTrip(ui[rememberKey]) ? ui[rememberKey] : fallback && fallback.id);
  fillSelect(select, trips.map((t) => [t.id, `${t.name} · ${formatDateRange(t.startDate, t.endDate)}`]), id || '');
  select.disabled = !trips.length;
  if (id) ui[rememberKey] = id;
  return id ? getTrip(id) : null;
}
function noTripsState(root) {
  root.replaceChildren(emptyState({ iconName: 'suitcase', title: 'Még nincs utazásod', text: 'Hozz létre egy utazást, és itt követheted a költségeit és helyszíneit.', action: { label: 'Új utazás', icon: 'plus', attrs: { 'data-action': 'new-trip' } } }));
}
function renderBudgetPage(params, { fresh } = {}) {
  if (fresh) ui.budgetFilter = 'all';
  const trip = pickTrip($('#budget-trip-select'), params.id, 'budgetTripId');
  if (!trip) { noTripsState($('#budget-root')); return; }
  renderBudgetManager($('#budget-root'), trip);
}
function renderMapPage(params) {
  const trip = pickTrip($('#map-trip-select'), params.id, 'mapTripId');
  if (!trip) { noTripsState($('#map-root')); return; }
  renderMap($('#map-root'), trip);
}

/* Térkép – sematikus, determinisztikusan generált városkép; a pozíciók nem valós koordináták. */
function placeCoords(location) {
  const h = hashString(normalize(location));
  return { x: 80 + (h % 841), y: 70 + (Math.floor(h / 841) % 470) };
}

function renderMap(root, trip) {
  const days = tripDayCount(trip);
  let day = ui.mapDay[trip.id];
  if (day === undefined) day = tripStatus(trip) === 'ongoing' ? currentDayIndex(trip) : 0;
  day = clamp(day, 0, days);
  ui.mapDay[trip.id] = day;

  const chips = el('div', { class: 'filter-chips', role: 'group', 'aria-label': 'Nap kiválasztása' },
    el('button', { type: 'button', class: `filter-chip${day === 0 ? ' is-active' : ''}`, 'data-action': 'map-day', 'data-trip': trip.id, 'data-day': 0, 'aria-pressed': String(day === 0) }, 'Összes nap'),
    ...Array.from({ length: days }, (_, i) => el('button', {
      type: 'button', class: `filter-chip${day === i + 1 ? ' is-active' : ''}`, 'data-action': 'map-day', 'data-trip': trip.id, 'data-day': i + 1, 'aria-pressed': String(day === i + 1),
    }, `${i + 1}. nap`)));

  if (!trip.activities.length) {
    root.replaceChildren(el('div', { class: 'stack' }, emptyState({
      iconName: 'map', title: 'Még nincs program ehhez az utazáshoz', text: 'A térkép a napi útiterv helyszíneit mutatja. Adj hozzá programokat, és itt megjelennek.',
      action: { label: 'Napi útiterv megnyitása', icon: 'calendar', attrs: { 'data-action': 'go', 'data-to': `trip/${trip.id}/itinerary` } },
    })));
    return;
  }

  const acts = day === 0
    ? Array.from({ length: days }, (_, i) => sortedDayItems(trip, i + 1)).flat()
    : sortedDayItems(trip, day);
  const points = [];
  acts.forEach((a, i) => {
    let { x, y } = placeCoords(a.location || a.title);
    while (points.some((p) => Math.abs(p.x - x) < 30 && Math.abs(p.y - y) < 30)) { x = x + 34 > 960 ? x - 300 : x + 34; y = clamp(y + 10, 50, 570); }
    points.push({ a, n: i + 1, x, y });
  });
  let selectedId = ui.mapSelected[trip.id];
  if (!points.some((p) => p.a.id === selectedId)) selectedId = points.length ? points[0].a.id : null;
  ui.mapSelected[trip.id] = selectedId;
  const selected = points.find((p) => p.a.id === selectedId);

  const svg = buildMapSvg(trip, points, selectedId);
  const detail = selected ? el('div', { class: 'map-detail' },
    el('p', { class: 'eyebrow', text: `${selected.n}. helyszín · ${dayLabel(trip, selected.a.day)}` }),
    el('h3', { class: 'map-detail__title', text: selected.a.title }),
    el('div', { class: 'map-detail__meta' },
      el('span', { class: 'chip' }, icon('pin'), selected.a.location),
      el('span', { class: 'chip' }, icon('clock'), `${selected.a.time}–${endTime(selected.a.time, selected.a.duration)}`),
      catChip(selected.a.category)),
    selected.a.note ? el('p', { class: 'map-detail__note', text: selected.a.note }) : null,
    el('div', { class: 'button-row' },
      el('button', { type: 'button', class: 'btn btn--secondary btn--sm', 'data-action': 'goto-activity', 'data-trip': trip.id, 'data-id': selected.a.id }, icon('calendar', 'icon icon--sm'), 'Megnyitás az útitervben'),
      el('a', { class: 'btn btn--ghost btn--sm', href: `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(`${selected.a.location}, ${trip.destination}`)}`, target: '_blank', rel: 'noopener noreferrer' }, icon('external', 'icon icon--sm'), 'Keresés a Google Térképen'))) : null;

  const listItems = [];
  let lastDay = null;
  points.forEach((p) => {
    if (day === 0 && p.a.day !== lastDay) {
      lastDay = p.a.day;
      listItems.push(el('li', { class: 'place-day', text: `${p.a.day}. nap${trip.dayTitles[p.a.day] ? ` · ${trip.dayTitles[p.a.day]}` : ''}` }));
    }
    listItems.push(el('li', {}, el('button', {
      type: 'button', class: `place-item${p.a.id === selectedId ? ' is-selected' : ''}`, 'data-action': 'map-select', 'data-trip': trip.id, 'data-id': p.a.id, 'aria-pressed': String(p.a.id === selectedId),
    },
    el('span', { class: 'place-item__num', text: String(p.n) }),
    el('span', {}, el('span', { class: 'place-item__title', text: p.a.title }), el('span', { class: 'place-item__sub', text: `${p.a.time} · ${p.a.location}` })))));
  });

  root.replaceChildren(el('div', { class: 'stack' },
    chips,
    el('div', { class: 'map-layout' },
      el('div', { class: 'stack stack--sm' },
        el('div', { class: 'map-card' },
          el('div', { class: 'map-canvas' }, svg, el('span', { class: 'map-badge' }, icon('info'), 'Sematikus nézet')),
          detail),
        el('p', { class: 'form-note' }, icon('info', 'icon icon--sm'), 'A térkép sematikus: a jelölők a programok sorrendjét mutatják, nem a valós földrajzi helyzetüket. A pontos helyet a Google Térkép-hivatkozással keresheted meg.')),
      el('section', { class: 'panel' },
        el('header', { class: 'panel__head' }, el('h2', { class: 'panel__title', text: day === 0 ? 'Összes helyszín' : `${day}. nap helyszínei` }), el('span', { class: 'chip', text: `${points.length} hely` })),
        el('ul', { class: 'place-list' }, listItems)))));
}

function buildMapSvg(trip, points, selectedId) {
  const W = 1000, H = 620;
  const rng = mulberry32(hashString(trip.id));
  const svg = svgEl('svg', { class: 'map-svg', viewBox: `0 0 ${W} ${H}`, role: 'img', 'aria-label': `Sematikus térkép ${points.length} helyszínnel` });
  svg.append(svgEl('rect', { class: 'map-land', x: 0, y: 0, width: W, height: H }));
  for (let i = 0; i < 5; i++) {
    svg.append(svgEl('rect', { class: 'map-park', x: Math.round(30 + rng() * 820), y: Math.round(30 + rng() * 470), width: Math.round(70 + rng() * 120), height: Math.round(50 + rng() * 90), rx: 30 }));
  }
  const grid = svgEl('g', { transform: `rotate(${(rng() * 18 - 9).toFixed(1)} ${W / 2} ${H / 2})` });
  for (let x = -300; x <= W + 300; x += 58 + Math.floor(rng() * 34)) grid.append(svgEl('line', { class: 'map-road', x1: x, y1: -300, x2: x, y2: H + 300 }));
  for (let y = -300; y <= H + 300; y += 54 + Math.floor(rng() * 30)) grid.append(svgEl('line', { class: 'map-road', x1: -300, y1: y, x2: W + 300, y2: y }));
  svg.append(grid);
  for (let i = 0; i < 3; i++) {
    const y1 = Math.round(rng() * H), y2 = Math.round(rng() * H), cx = Math.round(200 + rng() * 600), cy = Math.round(rng() * H);
    const d = `M -20 ${y1} Q ${cx} ${cy} ${W + 20} ${y2}`;
    svg.append(svgEl('path', { class: 'map-road map-road--major', d }), svgEl('path', { class: 'map-road map-road--major-core', d }));
  }
  const ry = 160 + rng() * 300;
  const river = `M -40 ${ry.toFixed(0)} C 250 ${(ry - 130 + rng() * 260).toFixed(0)}, 620 ${(ry - 150 + rng() * 300).toFixed(0)}, ${W + 40} ${(ry - 90 + rng() * 180).toFixed(0)}`;
  svg.append(svgEl('path', { class: 'map-water', 'stroke-width': 40, d: river }), svgEl('path', { class: 'map-water-edge', d: river }));

  /* Díszítő firkák: fák, hegyek, hullámok – a jelölőktől távol */
  const decor = svgEl('g', { class: 'map-decor', 'aria-hidden': 'true' });
  const free = (x, y, r) => points.every((p) => Math.hypot(p.x - x, p.y - y) > r);
  const shapes = [['tree', 30, 38], ['tree', 26, 34], ['tree', 30, 38], ['mountains', 90, 60], ['wave', 70, 24], ['tree', 28, 36], ['cloud', 70, 42]];
  shapes.forEach(([name, w, h]) => {
    for (let tries = 0; tries < 12; tries++) {
      const x = 40 + rng() * (W - 140), y = 40 + rng() * (H - 120);
      if (free(x + w / 2, y + h / 2, 70)) { decor.append(svgEl('use', { href: `#d-${name}`, x: Math.round(x), y: Math.round(y), width: w, height: h, class: 'doodle' })); break; }
    }
  });
  svg.append(decor);
  svg.append(svgEl('text', { class: 'map-label', x: W - 28, y: H - 24, 'text-anchor': 'end' }, trip.destination));
  svg.append(svgEl('use', { href: '#d-compass', x: W - 104, y: 18, width: 84, height: 84, class: 'doodle map-decor' }));

  /* Útvonal naponként, a bejárás sorrendjében */
  const byDay = {};
  points.forEach((p) => { (byDay[p.a.day] = byDay[p.a.day] || []).push(p); });
  Object.values(byDay).forEach((list) => {
    if (list.length > 1) svg.append(svgEl('polyline', { class: 'map-route', points: list.map((p) => `${p.x},${p.y}`).join(' ') }));
  });
  /* Csepp alakú jelölők: a hegyük pontosan a helyszínre mutat */
  points.forEach((p) => {
    const sel = p.a.id === selectedId;
    const s = sel ? 1.2 : 1;
    svg.append(svgEl('g', {
      class: `map-pin${sel ? ' is-selected' : ''}`, transform: `translate(${p.x} ${p.y})`, tabindex: '0', role: 'button',
      'aria-label': `${p.n}. ${p.a.title}, ${p.a.location}`, 'data-action': 'map-select', 'data-trip': trip.id, 'data-id': p.a.id,
    },
    svgEl('ellipse', { class: 'map-pin__halo', cx: 0, cy: 0, rx: 22, ry: 9 }),
    svgEl('path', { class: 'map-pin__body', transform: `scale(${s})`, d: 'M0 0 C -5 -9 -15 -16 -15 -27 A 15 15 0 1 1 15 -27 C 15 -16 5 -9 0 0 Z' }),
    svgEl('text', { class: 'map-pin__num', x: 0, y: -27 * s }, String(p.n))));
  });
  return svg;
}

/* ---------- 11. AI-útitervgenerátor (szimuláció) ----------
   A prototípus nem hív nyelvi modellt. Az úti célhoz tartozó programkészletből
   választ a stílus, az érdeklődés és a tempó alapján, majd ugyanolyan strukturált
   objektumot állít elő, amilyet a végleges rendszer az LLM JSON-válaszából kapna.
   Rekordformátum: idősáv|cím|helyszín|kategória|perc|költség EUR/fő|városrész|címkék
   (idősáv: m = délelőtt, a = délután, l = ebéd, e = este) */
const GEN_POOLS = {
  rome: `
m|Colosseum és Forum Romanum|Piazza del Colosseo|sight|180|18|Ókori Róma|history architecture photo
m|Vatikáni Múzeumok és Sixtus-kápolna|Viale Vaticano|culture|180|25|Vatikán és Prati|art history
m|Pantheon és Piazza Navona reggeli sétával|Piazza della Rotonda|sight|120|5|Centro Storico|architecture history photo
m|Via Appia Antica kerékpárral|Parco dell'Appia Antica|nature|210|30|Testaccio és Via Appia|history nature hidden adventure
m|Trastevere sikátorai és Santa Maria in Trastevere|Piazza di Santa Maria in Trastevere|sight|120|0|Trastevere|hidden photo architecture
m|San Clemente-bazilika: három réteg történelem|Via Labicana 95|culture|90|10|Monti|history hidden
a|Kapitóliumi Múzeumok|Piazza del Campidoglio|culture|120|16|Ókori Róma|art history
a|Szent Péter-bazilika és a kupola|Piazza San Pietro|sight|120|10|Vatikán és Prati|architecture photo
a|Angyalvár és séta a Tiberis partján|Lungotevere Castello 50|sight|90|16|Vatikán és Prati|history photo
a|Galleria Borghese és a Villa Borghese park|Piazzale Scipione Borghese 5|culture|150|22|Centro Storico|art relax
a|Gianicolo-domb kilátó|Piazzale Giuseppe Garibaldi|sight|60|0|Trastevere|photo romantic hidden relax
a|Aventinus: Narancskert és a máltai kulcslyuk|Via di Santa Sabina|sight|90|0|Testaccio és Via Appia|hidden romantic photo
a|Monti vintage boltjai és műhelyei|Via del Boschetto|shopping|90|0|Monti|shopping hidden
a|Trevi-kút és Spanyol lépcső|Piazza di Trevi|sight|90|0|Centro Storico|architecture photo romantic
l|Ebéd: Pizzarium Bonci|Via della Meloria 43|food|45|15|Vatikán és Prati|food
l|Ebéd a Testaccio piacon|Mercato di Testaccio|food|60|15|Testaccio és Via Appia|food hidden
l|Ebéd: supplì és pizza al taglio|Via dei Banchi Vecchi 143|food|45|12|Centro Storico|food
l|Ebéd: Trattoria Monti|Via di San Vito 13a|food|75|28|Monti|food
l|Ebéd: Da Enzo al 29|Via dei Vascellari 29|food|60|30|Trastevere|food hidden
l|Ebéd: La Taverna dei Fori Imperiali|Via della Madonna dei Monti 9|food|75|28|Ókori Róma|food
e|Vacsora: Roscioli Salumeria|Via dei Giubbonari 21|food|120|60|Centro Storico|food romantic
e|Aperitivo és vacsora a Monti negyedben|Piazza della Madonna dei Monti|food|120|40|Monti|food nightlife hidden
e|Főzőkurzus: friss tészta és tiramisu|Trastevere|food|180|75|Trastevere|food hidden
e|Vacsora: Flavio al Velavevodetto|Via di Monte Testaccio 97|food|120|40|Testaccio és Via Appia|food hidden
e|Vacsora Pratiban, a Vatikán mögött|Via Cola di Rienzo|food|120|40|Vatikán és Prati|food
e|Esti séta a kivilágított Fórumoknál|Via dei Fori Imperiali|sight|90|0|Ókori Róma|romantic photo history`,
  paris: `
m|Louvre – a nagy klasszikusok, reggeli belépéssel|Rue de Rivoli|culture|180|22|Louvre és Tuileriák|art history
m|Montmartre és a Sacré-Cœur|Parvis du Sacré-Cœur|sight|150|0|Montmartre|architecture photo romantic
m|Versailles-i kastély és kertek|Place d'Armes, Versailles|culture|300|32|Versailles|history architecture art
m|Le Marais rejtett udvarai és a Place des Vosges|Place des Vosges|sight|120|0|Le Marais|hidden architecture photo
m|Eiffel-torony, második szint|Champ de Mars|sight|150|29|Eiffel és Trocadéro|photo architecture romantic
m|Notre-Dame és az Île de la Cité|Parvis Notre-Dame|sight|120|0|Rive Gauche|history architecture
a|Musée d'Orsay|Esplanade Valéry Giscard d'Estaing|culture|150|16|Rive Gauche|art
a|Musée de l'Orangerie – Monet tavirózsái|Jardin des Tuileries|culture|90|13|Louvre és Tuileriák|art relax
a|Luxembourg-kert és Saint-Germain|Jardin du Luxembourg|rest|90|0|Rive Gauche|relax romantic
a|Séta a Canal Saint-Martin mentén|Quai de Valmy|sight|90|0|Le Marais|hidden photo relax
a|Galeries Lafayette tetőterasza|Boulevard Haussmann 40|shopping|120|0|Louvre és Tuileriák|shopping photo
a|Musée Rodin és a szoborkert|Rue de Varenne 77|culture|90|14|Eiffel és Trocadéro|art romantic
a|Shakespeare and Company és a Latin negyed|Rue de la Bûcherie 37|shopping|75|0|Rive Gauche|hidden shopping
l|Ebéd: L'As du Fallafel|Rue des Rosiers 34|food|45|12|Le Marais|food
l|Ebéd a Marché des Enfants Rouges-ban|Rue de Bretagne 39|food|60|18|Le Marais|food hidden
l|Piknik a Tuileriákban|Jardin des Tuileries|food|60|12|Louvre és Tuileriák|food relax romantic
l|Ebéd: Le Consulat|Rue Norvins 18|food|60|25|Montmartre|food
l|Ebéd: crêpe Montparnasse-on|Rue du Montparnasse|food|60|18|Rive Gauche|food
e|Vacsora: Bouillon Chartier|Rue du Faubourg Montmartre 7|food|90|25|Montmartre|food
e|Szajna-hajózás naplementekor|Port de la Bourdonnais|sight|75|18|Eiffel és Trocadéro|romantic photo
e|Vacsora egy Saint-Germain-i bisztróban|Rue Saint-Benoît|food|120|55|Rive Gauche|food romantic
e|Bor és sajt a Le Marais-ban|Rue Vieille du Temple|food|120|40|Le Marais|food nightlife hidden
e|Trocadéro: a csillogó Eiffel-torony|Place du Trocadéro|sight|60|0|Eiffel és Trocadéro|romantic photo`,
  barcelona: `
m|Sagrada Família, toronylátogatással|Carrer de Mallorca 401|sight|120|36|Eixample|architecture photo
m|Park Güell kora reggel|Carrer d'Olot|sight|120|18|Gràcia|architecture photo nature
m|Barri Gòtic és a katedrális|Pla de la Seu|sight|120|0|Barri Gòtic|history architecture hidden
m|Casa Batlló|Passeig de Gràcia 43|culture|90|35|Eixample|architecture art
m|Montjuïc: felvonó és erőd|Carretera de Montjuïc 66|sight|150|14|Montjuïc|photo history
m|Bunkers del Carmel kilátó|Carrer de Marià Labèrnia|sight|90|0|Gràcia|photo hidden
a|Picasso Múzeum|Carrer de Montcada 15|culture|120|15|El Born|art
a|La Pedrera tetőterasza|Passeig de Gràcia 92|culture|90|28|Eixample|architecture art
a|Strand és úszás Barcelonetán|Platja de la Barceloneta|rest|150|0|Barceloneta|beach relax
a|Gràcia terei és kis boltjai|Plaça del Sol|shopping|90|0|Gràcia|hidden shopping
a|Palau de la Música Catalana|Carrer Palau de la Música 4|culture|75|22|El Born|architecture art
a|Fundació Joan Miró|Parc de Montjuïc|culture|90|15|Montjuïc|art
a|Ciutadella park és a Diadalív|Passeig de Lluís Companys|rest|75|0|El Born|relax photo
l|Ebéd: La Boqueria piac|La Rambla 91|food|60|20|Barri Gòtic|food
l|Tapas-ebéd: Bar Cañete|Carrer de la Unió 17|food|75|35|Barri Gòtic|food
l|Paella a tengerparton: Can Solé|Carrer de Sant Carles 4|food|90|35|Barceloneta|food beach
l|Ebéd: El Xampanyet|Carrer de Montcada 22|food|60|25|El Born|food hidden
l|Vermut és tapas Gràciában|Plaça de la Virreina|food|60|22|Gràcia|food hidden
e|Tapas-túra El Bornban|Passeig del Born|food|150|45|El Born|food nightlife
e|Vacsora: Cervecería Catalana|Carrer de Mallorca 236|food|90|35|Eixample|food
e|Naplemente a Montjuïcon és a Varázskút|Plaça de Carles Buïgas|sight|90|0|Montjuïc|romantic photo
e|Koktélbár a Gòtic negyedben|Carrer d'en Gignàs|food|120|30|Barri Gòtic|nightlife food
e|Vacsora a kikötőben|Port Vell|food|120|50|Barceloneta|food romantic beach`,
  amalfi: `
m|Sentiero degli Dei túra|Bomerano, Agerola|nature|240|0|Positano|nature adventure photo
m|Hajóval Caprira, Kék-barlang|Marina Grande, Capri|sight|300|75|Capri|beach photo adventure
m|Villa Rufolo kertjei|Piazza Duomo, Ravello|culture|90|8|Ravello|architecture romantic photo
m|Amalfi dóm és a papírmúzeum|Piazza Duomo, Amalfi|culture|120|12|Amalfi és Atrani|history art
m|Sorrento óvárosa és a citromligetek|Corso Italia, Sorrento|sight|150|0|Sorrento|food photo
a|Strandolás a Spiaggia Grandén|Spiaggia Grande, Positano|rest|180|25|Positano|beach relax
a|Villa Cimbrone és a Végtelen terasza|Via Santa Chiara 26, Ravello|sight|90|10|Ravello|romantic photo
a|Atrani sikátorai|Piazza Umberto I, Atrani|sight|75|0|Amalfi és Atrani|hidden photo
a|Fiordo di Furore|Via Trasita, Furore|nature|60|0|Amalfi és Atrani|hidden nature photo
a|Kerámiaboltok Vietri sul Maréban|Vietri sul Mare|shopping|90|0|Amalfi és Atrani|shopping
a|Augustus-kertek, Capri|Via Matteotti, Capri|sight|60|3|Capri|photo romantic
l|Ebéd: Da Vincenzo|Viale Pasitea 172, Positano|food|75|40|Positano|food
l|Ebéd: Lo Scoglio, Marina del Cantone|Marina del Cantone|food|90|55|Sorrento|food beach
l|Ebéd: Il Mulino|Via delle Cartiere 36, Amalfi|food|60|28|Amalfi és Atrani|food hidden
l|Limoncello-kóstoló és ebéd|Ravello|food|75|30|Ravello|food
e|Vacsora naplementekor Positanóban|Via Cristoforo Colombo, Positano|food|120|65|Positano|food romantic
e|Vacsora: Lo Smeraldino|Piazzale dei Protontini 1, Amalfi|food|120|50|Amalfi és Atrani|food romantic beach
e|Esti koncert Ravellóban|Auditorium Oscar Niemeyer, Ravello|culture|90|30|Ravello|art romantic`,
  alps: `
m|Gornergrat-vasút a Monte Rosához|Gornergrat Bahn, Zermatt|sight|210|99|Gornergrat|photo nature
m|Matterhorn Glacier Paradise|Matterhorn Express, Zermatt|sight|240|120|Matterhorn Glacier Paradise|adventure photo nature
m|Öt tó túra (5-Seenweg)|Blauherd|nature|240|35|Sunnegga és Rothorn|nature adventure photo
m|Gleccserszurdok és függőhíd|Gornerschlucht|nature|120|5|Zermatt|nature adventure hidden
m|Riffelsee: a tóban tükröződő Matterhorn|Rotenboden|nature|150|0|Gornergrat|photo romantic nature
a|Matterhorn Múzeum|Kirchplatz 11, Zermatt|culture|90|12|Zermatt|history
a|Ösvény a Schwarzseeig|Schwarzsee|nature|180|0|Matterhorn Glacier Paradise|adventure nature
a|Charles Kuonen függőhíd|Randa|nature|240|0|Täsch-völgy|adventure photo hidden
a|Wellness és szauna|Zermatt|rest|120|45|Zermatt|relax
a|Hinterdorf régi pajtái|Hinterdorfstrasse|sight|60|0|Zermatt|hidden history photo
a|Vásárlás a Bahnhofstrassén|Bahnhofstrasse, Zermatt|shopping|60|0|Zermatt|shopping
l|Ebéd: Chez Vrony|Findeln|food|90|45|Sunnegga és Rothorn|food romantic
l|Ebéd: Findlerhof|Findeln|food|90|45|Sunnegga és Rothorn|food
l|Rösti egy hegyi kunyhóban|Riffelalp|food|60|35|Gornergrat|food
l|Ebéd: Restaurant Stafelalp|Stafel|food|75|38|Matterhorn Glacier Paradise|food hidden
e|Fondü-vacsora: Whymper-Stube|Bahnhofstrasse 80|food|120|55|Zermatt|food romantic
e|Raclette-vacsora a Schäferstubében|Riedstrasse 2|food|120|50|Zermatt|food
e|Esti séta a Matterhorn látképével|Kirchbrücke|sight|45|0|Zermatt|romantic photo`,
  lisbon: `
m|28-as villamos és Alfama|Largo Martim Moniz|sight|120|3|Alfama|history photo
m|Belémi torony és a Jerónimos-kolostor|Praça do Império|culture|180|18|Belém|history architecture
m|Sintra: Pena-palota|Estrada da Pena, Sintra|sight|300|20|Sintra|architecture photo nature
m|São Jorge vár|Rua de Santa Cruz do Castelo|sight|120|15|Alfama|history photo
m|Feira da Ladra bolhapiac|Campo de Santa Clara|shopping|90|0|Alfama|hidden shopping
a|Azulejo Múzeum|Rua da Madre de Deus 4|culture|90|8|Alfama|art hidden
a|LX Factory és a Ler Devagar könyvesbolt|Rua Rodrigues de Faria 103|shopping|120|0|LX Factory|hidden shopping photo
a|Miradouro da Senhora do Monte kilátó|Largo Monte|sight|45|0|Alfama|photo romantic hidden
a|Gulbenkian Múzeum és kert|Avenida de Berna 45A|culture|120|10|Bairro Alto|art relax
a|Chiado kávézói és a Bertrand könyvesbolt|Rua Garrett|rest|90|5|Baixa és Chiado|relax shopping
a|Quinta da Regaleira beavatási kútja|Rua Barbosa du Bocage 5, Sintra|sight|120|12|Sintra|hidden photo architecture
l|Ebéd: Time Out Market|Avenida 24 de Julho|food|60|18|Baixa és Chiado|food
l|Pastéis de Belém|Rua de Belém 84|food|30|5|Belém|food
l|Ebéd: Taberna da Rua das Flores|Rua das Flores 103|food|75|25|Baixa és Chiado|food hidden
l|Grillezett szardínia Alfamában|Rua de São Pedro|food|60|18|Alfama|food hidden
e|Fado-est Alfamában|Rua de São João da Praça|food|150|45|Alfama|food romantic nightlife
e|Vacsora: Cervejaria Ramiro|Avenida Almirante Reis 1|food|120|40|Baixa és Chiado|food
e|Naplemente a Miradouro de Santa Catarinán|Rua de Santa Catarina|sight|60|0|Bairro Alto|romantic photo
e|Bairro Alto esti élete|Rua da Atalaia|food|150|30|Bairro Alto|nightlife food`,
  generic: `
m|Vezetett óvárosi séta|{d}, óváros|sight|150|15|Óváros|history architecture photo
m|A város fő múzeuma|{d}, belváros|culture|150|15|Belváros|art history
m|Kilátópont és panorámaséta|{d}, kilátó|sight|90|0|Vízpart és parkok|photo romantic
m|Helyi piac és termelői standok|{d}, vásárcsarnok|food|90|10|Belváros|food hidden
m|Félnapos kirándulás a környéken|{d} környéke|nature|240|30|Környék|nature adventure
a|Botanikus kert vagy városi park|{d}, városliget|rest|90|0|Vízpart és parkok|relax nature
a|Katedrális és a történelmi negyed|{d}, főtér|sight|90|5|Óváros|history architecture
a|Kortárs galéria|{d}, művészeti negyed|culture|90|12|Belváros|art hidden
a|Kézműves boltok és design üzletek|{d}, belváros|shopping|90|0|Belváros|shopping hidden
a|Hajókázás vagy séta a vízparton|{d}, rakpart|sight|75|15|Vízpart és parkok|romantic photo relax
a|Kávézó-túra a helyiek kedvenceivel|{d}, régi negyed|food|90|12|Óváros|food hidden
l|Ebéd egy helyi bisztróban|{d}, belváros|food|60|20|Belváros|food
l|Utcai ételek kóstolása|{d}, piac|food|45|12|Óváros|food hidden
l|Ebéd a vízparton|{d}, rakpart|food|75|25|Vízpart és parkok|food romantic
e|Vacsora egy hagyományos étteremben|{d}, óváros|food|120|35|Óváros|food
e|Kóstolómenü egy kortárs étteremben|{d}, belváros|food|150|60|Belváros|food romantic
e|Esti séta és egy pohár bor|{d}, főtér|food|90|15|Óváros|romantic nightlife
e|Élő zene egy helyi bárban|{d}, régi negyed|food|120|25|Óváros|nightlife hidden`,
};

function parsePool(text, destName) {
  return text.trim().split('\n').map((line) => {
    const [slot, title, location, category, duration, cost, area, tags] = line.split('|');
    return {
      slot, title, location: location.replace('{d}', destName), category,
      duration: Number(duration), cost: Number(cost), area, tags: tags.split(' '),
    };
  });
}

/* Természetes nyelvű kérés értelmezése (szabályalapú szimuláció) */
const NUM_WORDS = { egy: 1, ket: 2, ketto: 2, harom: 3, negy: 4, ot: 5, hat: 6, het: 7, nyolc: 8, kilenc: 9, tiz: 10, tizenegy: 11, tizenket: 12, tizenketto: 12, tizennegy: 14 };
const NUM_RE = '(\\d{1,2}|tizenegy|tizenketto|tizenket|tizennegy|egy|ketto|ket|harom|negy|ot|hat|het|nyolc|kilenc|tiz)';
const MONTH_KEYS = ['januar', 'februar', 'marcius', 'aprilis', 'majus', 'junius', 'julius', 'augusztus', 'szeptember', 'oktober', 'november', 'december'];
const toNum = (w) => (/^\d+$/.test(w) ? Number(w) : NUM_WORDS[w] || null);

function parseTravelRequest(text) {
  const n = normalize(text);
  const r = { interests: [], chips: [] };
  if (!n.trim()) return r;

  const dest = findDestination(n);
  if (dest) { r.destination = dest.name; r.chips.push(`Úti cél: ${dest.name}`); }

  let m = n.match(new RegExp(`(?:^|[^a-z0-9])${NUM_RE}\\s*-?\\s*nap(os|ot|ra|ig)?\\b`));
  if (m) r.days = toNum(m[1]);
  if (!r.days && (m = n.match(new RegExp(`(?:^|[^a-z0-9])${NUM_RE}\\s*-?\\s*het(es|et|re)\\b`)))) r.days = toNum(m[1]) * 7;
  if (!r.days && /hosszu hetveg/.test(n)) r.days = 3;
  else if (!r.days && /hetveg/.test(n)) r.days = 2;
  if (r.days) { r.days = clamp(r.days, 1, 14); r.chips.push(`${r.days} nap`); }

  if ((m = n.match(new RegExp(`(?:^|[^a-z0-9])${NUM_RE}\\s*(fo|fore|fos|szemely|ember)`)))) r.travelers = toNum(m[1]);
  else if (/kettesben|parommal|parjammal|feleseg|ferjem|baratnommel|baratommal/.test(n)) r.travelers = 2;
  else if (/egyedul|szolo/.test(n)) r.travelers = 1;
  else if (/csalad/.test(n)) r.travelers = 4;
  if (r.travelers) { r.travelers = clamp(r.travelers, 1, 12); r.chips.push(`${r.travelers} fő`); }

  if ((m = n.match(/(\d[\d\s.]{1,9})\s*(eur|euro|€|ft|forint|huf)\b/))) {
    r.budget = Number(m[1].replace(/[\s.]/g, ''));
    r.currency = /ft|forint|huf/.test(m[2]) ? 'HUF' : 'EUR';
    r.chips.push(`Keret: ${formatMoney(r.budget, r.currency)}`);
  } else if (/olcso|takarekos|kis (koltseg|penz|keret)|kevesbol|keves penz|alacsony/.test(n)) { r.budgetLevel = 'low'; r.chips.push('Takarékos keret'); }
  else if (/luxus|kenyelmes|magas(abb)? (koltseg|keret)|bokezu|nagy keret/.test(n)) { r.budgetLevel = 'high'; r.chips.push('Bőkezű keret'); }
  else if (/kozepes|atlagos/.test(n)) { r.budgetLevel = 'mid'; r.chips.push('Közepes keret'); }

  const styleRules = [['romantic', /romantik|naszut|evfordulo|kettesben/], ['food', /gasztro|kulinar/], ['adventure', /kaland|aktiv|turaz|\btura\b|\bturak/], ['relax', /pihen|lazit|wellness/], ['culture', /kultur|tortenel|muzeum/]];
  const style = styleRules.find(([, re]) => re.test(n));
  if (style) { r.style = style[0]; r.chips.push(`Stílus: ${TRAVEL_STYLES[style[0]].label.toLowerCase()}`); }

  const interestRules = {
    history: /tortenel|okor|romok|kozepkor/, art: /muzeum|muvesz|galeri|kiallit/,
    food: /etterem|ettermek|gasztro|etel|tapas|bisztro|bor\b|borok|kave|piac|konyha/,
    hidden: /kevesbe turistas|rejtett|eldugott|nem turistas|kevesbe ismert|helyi/,
    architecture: /epitesz|templom|katedral|gaudi/, nature: /termeszet|\btura|turaz|hegy|kirandul/,
    beach: /tengerpart|strand|furdes|tenger\b/, shopping: /vasarl|shopping/,
    nightlife: /ejszakai|buli|koktel|bar\b/, photo: /foto|kilato|naplemente/,
  };
  Object.entries(interestRules).forEach(([key, re]) => { if (re.test(n)) { r.interests.push(key); r.chips.push(INTERESTS[key]); } });

  if (/laza|nyugodt|lassu|pihenos/.test(n)) r.pace = 'relaxed';
  else if (/intenziv|sok program|porgos|aktiv/.test(n)) r.pace = 'intense';
  else if (/kiegyensulyozott/.test(n)) r.pace = 'balanced';
  if (r.pace) r.chips.push(`Tempó: ${PACES[r.pace].label.toLowerCase()}`);

  const monthIdx = MONTH_KEYS.findIndex((k) => n.includes(k));
  const season = /tavasz/.test(n) ? 3 : /nyar/.test(n) ? 6 : /\bosz/.test(n) ? 9 : /\b(tel|telen)\b/.test(n) ? 0 : -1;
  r.month = monthIdx >= 0 ? monthIdx : season;
  if (r.month >= 0) r.chips.push(monthIdx >= 0 ? `Időszak: ${MONTHS[monthIdx]}` : `Időszak: ${['tél', '', '', 'tavasz', '', '', 'nyár', '', '', 'ősz'][season]}`);
  return r;
}

function suggestedStart(month) {
  const t = today();
  if (month === undefined || month < 0) return addDays(t, 30);
  let year = t.getFullYear();
  if (month < t.getMonth() || (month === t.getMonth() && t.getDate() > 10)) year++;
  return new Date(year, month, 12);
}

function setGenField(name, value, overwrite) {
  const field = $('#gen-form').elements[name];
  if (!field || value === undefined || value === null) return false;
  if (!overwrite && String(field.value || '').trim()) return false;
  field.value = value;
  return true;
}
function applyParsed(p, overwrite) {
  const form = $('#gen-form');
  setGenField('destination', p.destination, overwrite);
  setGenField('travelers', p.travelers, overwrite);
  if (p.days) {
    const startField = form.elements.startDate;
    let start = parseDate(startField.value);
    if (!start || overwrite) start = p.month >= 0 ? suggestedStart(p.month) : (start || suggestedStart());
    startField.value = toISODate(start);
    form.elements.endDate.value = toISODate(addDays(start, p.days - 1));
  } else if (p.month >= 0 && (overwrite || !form.elements.startDate.value)) {
    const start = suggestedStart(p.month);
    form.elements.startDate.value = toISODate(start);
    if (!form.elements.endDate.value || overwrite) form.elements.endDate.value = toISODate(addDays(start, 3));
  }
  if (p.currency) form.elements.currency.value = p.currency;
  if (p.budget) setGenField('budget', p.budget, overwrite);
  else if (p.budgetLevel) {
    const start = parseDate(form.elements.startDate.value), end = parseDate(form.elements.endDate.value);
    const days = start && end ? diffDays(start, end) + 1 : (p.days || 4);
    const travelers = Number(form.elements.travelers.value) || 2;
    const perDay = { low: 100, mid: 200, high: 380 }[p.budgetLevel];
    const cur = form.elements.currency.value;
    setGenField('budget', roundBudget(convertMoney(perDay * days * travelers, 'EUR', cur), cur), overwrite);
  }
  if (p.style && (overwrite || !getAll(form, 'style').length)) { const r = form.querySelector(`[name="style"][value="${p.style}"]`); if (r) r.checked = true; }
  if (p.pace && overwrite) { const r = form.querySelector(`[name="pace"][value="${p.pace}"]`); if (r) r.checked = true; }
  if (p.interests.length && overwrite) $$('[name="interests"]', form).forEach((c) => { c.checked = p.interests.includes(c.value); });
  else p.interests.forEach((key) => { const c = form.querySelector(`[name="interests"][value="${key}"]`); if (c) c.checked = true; });
  clearErrors(form);
}
function showParsedChips(p) {
  const box = $('#gen-parsed');
  box.hidden = false;
  if (!p.chips.length) {
    box.replaceChildren(el('p', { class: 'parsed__title' }, icon('info', 'icon icon--sm'), 'Nem találtam felismerhető adatot. Írd bele például az úti célt, a napok és az utazók számát.'));
    return;
  }
  box.replaceChildren(
    el('p', { class: 'parsed__title' }, icon('check', 'icon icon--sm'), 'Felismert adatok, átvezetve az űrlapra:'),
    el('div', { class: 'parsed__chips' }, p.chips.map((c) => el('span', { class: 'chip', text: c }))));
}

function readGenForm() {
  const form = $('#gen-form');
  const d = readForm(form);
  return {
    prompt: (d.prompt || '').trim(),
    destination: (d.destination || '').trim(),
    startDate: d.startDate,
    endDate: d.endDate,
    travelers: Number(d.travelers),
    budget: parseAmount(d.budget),
    currency: CURRENCIES[d.currency] ? d.currency : 'EUR',
    style: TRAVEL_STYLES[d.style] ? d.style : 'culture',
    interests: getAll(form, 'interests'),
    pace: PACES[d.pace] ? d.pace : 'balanced',
  };
}
function validateGen(d) {
  const errors = {};
  const a = parseDate(d.startDate), b = parseDate(d.endDate);
  if (!d.destination) errors.destination = 'Add meg az úti célt, vagy írd bele a leírásba.';
  if (!a) errors.startDate = 'Add meg az utazás kezdetét.';
  if (!b) errors.endDate = 'Add meg az utazás végét.';
  if (a && b && b < a) errors.endDate = 'Az utazás vége nem lehet a kezdete előtt.';
  if (a && b && diffDays(a, b) + 1 > 14) errors.endDate = 'A prototípus legfeljebb 14 napos útitervet készít.';
  if (!Number.isInteger(d.travelers) || d.travelers < 1 || d.travelers > 12) errors.travelers = 'Az utazók száma 1 és 12 között lehet.';
  if (d.budget !== null && (Number.isNaN(d.budget) || d.budget < 0)) errors.budget = 'A keret nem lehet negatív.';
  return errors;
}

const PACE_SLOTS = {
  relaxed: [['m', '10:00'], ['l', '13:00'], ['rest', '15:30'], ['e', '19:30']],
  balanced: [['m', '09:30'], ['l', '12:30'], ['a', '15:00'], ['e', '19:30']],
  intense: [['m', '08:30'], ['a', '11:00'], ['l', '13:00'], ['a', '14:30'], ['a', '17:00'], ['e', '20:00']],
};

/** Strukturált útiterv előállítása – ez helyettesíti a nyelvi modell válaszát. */
function generateItinerary(input, seed) {
  const rng = mulberry32(hashString(`${input.destination}|${input.style}|${input.pace}|${seed}`));
  const meta = findDestination(input.destination);
  const destName = meta ? meta.name : capitalize(input.destination);
  const pool = meta && GEN_POOLS[meta.key] ? parsePool(GEN_POOLS[meta.key], destName) : [];
  const generic = parsePool(GEN_POOLS.generic, destName);
  const areas = [...new Set((pool.length ? pool : generic).map((i) => i.area))];
  const offset = Math.floor(rng() * areas.length);
  const days = diffDays(parseDate(input.startDate), parseDate(input.endDate)) + 1;
  const prefTags = new Set([...input.interests, ...TRAVEL_STYLES[input.style].tags]);
  const cur = input.currency;

  const perPersonDayEUR = input.budget ? convertMoney(input.budget, cur, 'EUR') / input.travelers / days : null;
  const level = perPersonDayEUR === null ? 'mid' : perPersonDayEUR < 140 ? 'low' : perPersonDayEUR < 280 ? 'mid' : 'high';
  const foodMult = { low: 0.75, mid: 1, high: 1.5 }[level];
  const used = new Set();
  const compatible = (slot, item) => (slot === 'm' || slot === 'a' ? item.slot === 'm' || item.slot === 'a' : item.slot === slot);
  const choose = (slot, area) => {
    const score = (i) => (i.area === area ? 3 : 0) + i.tags.filter((t) => prefTags.has(t)).length * 2 + (i.slot === slot ? 1 : 0) + rng() * 1.5;
    for (const list of [pool, generic]) {
      const candidates = list.filter((i) => compatible(slot, i) && !used.has(i.title));
      if (candidates.length) {
        const best = candidates.reduce((a, b) => (score(b) > score(a) ? b : a));
        used.add(best.title);
        return best;
      }
    }
    const fallback = generic.filter((i) => compatible(slot, i));
    return fallback[Math.floor(rng() * fallback.length)];
  };
  const toActivity = (item, day, time) => ({
    id: uid('act'), day, time, order: 0, title: item.title, location: item.location, category: item.category, duration: item.duration,
    cost: roundMoney(convertMoney(item.cost * input.travelers * (item.category === 'food' ? foodMult : 1), 'EUR', cur), cur),
    note: item.note || '',
  });

  const activities = [];
  const dayTitles = {};
  for (let d = 1; d <= days; d++) {
    const area = areas[(d - 1 + offset) % areas.length];
    dayTitles[d] = d === 1 && days > 1 ? `Érkezés · ${area}` : area;
    let slots = PACE_SLOTS[input.pace].slice();
    if (days > 1 && d === 1) {
      activities.push(toActivity({ title: 'Érkezés és bejelentkezés a szállásra', location: `${destName}, szállás`, category: 'transport', duration: 90, cost: 0 }, d, '12:00'));
      slots = slots.filter(([, t]) => t >= '14:00').map(([s, t]) => (s === 'rest' ? ['a', '16:00'] : [s, t]));
    }
    if (days > 1 && d === days) {
      slots = slots.filter(([s, t]) => t < '13:30' && s !== 'rest');
    }
    slots.forEach(([slot, time]) => {
      if (slot === 'rest') {
        activities.push(toActivity({ title: 'Szabadidő, pihenő a szálláson', location: `${destName}, szállás`, category: 'rest', duration: 120, cost: 0 }, d, time));
        return;
      }
      const item = choose(slot, area);
      if (item) activities.push(toActivity(item, d, time));
    });
    if (days > 1 && d === days) {
      activities.push(toActivity({ title: 'Kijelentkezés és hazautazás', location: `${destName}, szállás`, category: 'transport', duration: 120, cost: 0 }, d, '15:00'));
    }
  }

  const trip = {
    id: 'draft', name: `${destName} – ${days} napos ${TRAVEL_STYLES[input.style].adj} útiterv`, destination: destName,
    country: meta ? meta.country : '', destKey: meta ? meta.key : null, startDate: input.startDate, endDate: input.endDate,
    travelers: input.travelers, currency: cur, budget: input.budget || 0, type: TRAVEL_STYLES[input.style].tripType,
    activities, dayTitles,
  };

  const styleText = {
    relax: 'A napok lazán indulnak, hosszú ebédekkel és szabadidővel a programok között.',
    culture: 'A napok gerincét a történelmi helyszínek és múzeumok adják; a népszerű helyeket a reggeli órákra tettük, hogy kevesebbet kelljen sorban állni.',
    food: 'Minden napra jutnak piacok, helyi specialitások és egy-egy emlékezetes vacsora.',
    adventure: 'Aktív programokat válogattunk: túrákat, kilátópontokat és sok mozgást a szabadban.',
    romantic: 'Naplementés kilátópontokat, hangulatos vacsorákat és nyugodtabb tempót terveztünk.',
  }[input.style];
  const levelText = {
    low: 'A takarékos kerethez ingyenes vagy olcsó programokat és egyszerűbb étkezőhelyeket választottunk.',
    mid: 'A kerethez a fizetős látnivalók és a megfizethető éttermek egyensúlyát kerestük.',
    high: 'A bőkezűbb keret kényelmesebb szállást és néhány különleges élményt is enged.',
  }[level];
  const summary = [
    meta ? meta.intro : `${destName} klasszikus és kevésbé ismert arcát is megmutatjuk: a terv általános programmintákból készült, ezeket érdemes konkrét helyekre cserélni.`,
    styleText,
    input.interests.includes('hidden') ? 'Ahol lehetett, a kevésbé zsúfolt helyeket részesítettük előnyben.' : '',
    levelText,
  ].filter(Boolean).join(' ');

  return { trip, input: { ...input }, summary, level, estimate: estimatePlan(trip, input, level) };
}

function estimatePlan(trip, input, level) {
  const cur = input.currency;
  const days = tripDayCount(trip);
  const nights = Math.max(0, days - 1);
  const rooms = Math.ceil(input.travelers / 2);
  const conv = (eur) => roundMoney(convertMoney(eur, 'EUR', cur), cur);
  const nightly = { low: 85, mid: 150, high: 280 }[level];
  const foodActs = trip.activities.filter((a) => a.category === 'food').reduce((s, a) => s + a.cost, 0);
  const otherActs = trip.activities.filter((a) => a.category !== 'food').reduce((s, a) => s + a.cost, 0);
  const rows = [
    { key: 'stay', label: `Szállás (${nights} éj, ${rooms} szoba)`, icon: 'bed', amount: conv(nightly * rooms * nights) },
    { key: 'food', label: 'Étkezés', icon: 'utensils', amount: foodActs + conv(12 * input.travelers * days) },
    { key: 'tickets', label: 'Programok és belépők', icon: 'ticket', amount: otherActs },
    { key: 'local', label: 'Helyi közlekedés', icon: 'bus', amount: conv(7 * input.travelers * days) },
    { key: 'travel', label: 'Odajutás (becslés)', icon: 'plane', amount: conv(160 * input.travelers) },
  ];
  return { rows, total: rows.reduce((s, r) => s + r.amount, 0) };
}

/* Generátor nézet */
function renderGenerator(params, { fresh } = {}) {
  const form = $('#gen-form');
  if (!ui.genInitialized) {
    ui.genInitialized = true;
    const p = state.profile;
    form.elements.currency.value = p.currency;
    const style = form.querySelector(`[name="style"][value="${p.style}"]`); if (style) style.checked = true;
    const pace = form.querySelector(`[name="pace"][value="${p.pace}"]`); if (pace) pace.checked = true;
    $$('[name="interests"]', form).forEach((c) => { c.checked = p.interests.includes(c.value); });
  }
  if (fresh && ui.pendingPrefill && ui.pendingPrefill.destKey) {
    const d = DESTINATIONS[ui.pendingPrefill.destKey];
    ui.pendingPrefill = null;
    form.elements.prompt.value = `Négynapos utazás ide: ${d.name}, két főre, kiegyensúlyozott tempóban. ${d.tagline}.`;
    form.elements.destination.value = d.name;
    form.elements.startDate.value = '';
    form.elements.endDate.value = '';
    $('#gen-parsed').hidden = true;
  }
  renderGenResult();
}

function renderGenResult() {
  const box = $('#gen-result');
  if (ui.genLoading) return;
  if (!ui.genDraft) {
    box.replaceChildren(el('div', { class: 'gen-empty' },
      el('div', { class: 'gen-empty__art', 'aria-hidden': 'true' },
        doodle('map', 'gen-empty__map'),
        doodle('plane', 'gen-empty__plane'),
        doodle('balloon', 'gen-empty__balloon'),
        doodle('star', 'gen-empty__star')),
      el('h2', { class: 'gen-empty__title', text: 'Itt jelenik meg az útiterv' }),
      el('p', { class: 'gen-empty__text', text: 'A példaszöveg már ki van töltve: egy kattintás a „Útiterv generálása” gombra, és megnézheted, mit javasol az Itinera.' }),
      el('ol', { class: 'gen-steps' },
        el('li', {}, el('span', {}, el('strong', { text: 'Írd le az utazást' }), 'Saját szavaiddal vagy a mezők kitöltésével.')),
        el('li', {}, el('span', {}, el('strong', { text: 'Generálj' }), 'Napi bontású terv készül, becsült költségekkel.')),
        el('li', {}, el('span', {}, el('strong', { text: 'Szerkeszd és mentsd' }), 'Minden program módosítható, mentés után saját utazásként kezelheted.')))));
    return;
  }
  const plan = ui.genDraft;
  const t = plan.trip;
  const days = tripDayCount(t);
  const cur = t.currency;
  const total = plan.estimate.total;
  const budget = plan.input.budget;
  const compare = budget
    ? (total <= budget
      ? el('p', { class: 'estimate__compare-value is-ok' }, icon('check', 'icon icon--sm'), `Belefér a keretbe, ${formatMoney(budget - total, cur)} tartalékkal.`)
      : el('p', { class: 'estimate__compare-value is-over' }, icon('alert', 'icon icon--sm'), `${formatMoney(total - budget, cur)} összeggel meghaladja a keretet.`))
    : el('p', { class: 'estimate__compare-value', text: 'Nem adtál meg keretet; mentéskor a becslés lesz a tervezett keret.' });

  const nameInput = el('input', { id: 'gen-trip-name', type: 'text', maxlength: '70', value: t.name, oninput: (e) => { t.name = e.target.value; } });

  box.replaceChildren(el('div', { class: 'gen-plan' },
    el('header', { class: 'gen-plan__head' },
      postmarkEl('AI-terv', `${days} nap`, t.destination.slice(0, 14), 'postmark--sm gen-plan__postmark'),
      el('div', { class: 'button-row button-row--tight' },
        el('span', { class: 'eyebrow eyebrow--ai' }, icon('sparkle', 'icon icon--sm'), 'Javasolt útiterv'),
        el('span', { class: 'chip chip--ai', text: 'Szimulált AI-válasz' })),
      el('h2', { class: 'gen-plan__title', text: `${t.destination}, ${days} nap` }),
      el('p', { class: 'gen-plan__summary', text: plan.summary }),
      el('div', { class: 'gen-plan__chips' },
        el('span', { class: 'chip' }, icon('calendar'), formatDateRange(t.startDate, t.endDate)),
        el('span', { class: 'chip' }, icon('users'), `${t.travelers} fő`),
        el('span', { class: 'chip' }, icon(TRAVEL_STYLES[plan.input.style].icon), TRAVEL_STYLES[plan.input.style].label),
        el('span', { class: 'chip' }, icon('clock'), PACES[plan.input.pace].label),
        plan.input.interests.map((i) => el('span', { class: interestChipClass(i), text: INTERESTS[i] }))),
      el('div', { class: 'field', style: 'margin-top:6px' }, el('label', { for: 'gen-trip-name', text: 'Mentés ezen a néven' }), nameInput),
      el('div', { class: 'gen-plan__actions' },
        el('button', { type: 'button', class: 'btn btn--primary', 'data-action': 'gen-save' }, icon('check', 'icon icon--sm'), 'Mentés utazásként'),
        el('button', { type: 'button', class: 'btn btn--ghost', 'data-action': 'gen-regenerate' }, icon('refresh', 'icon icon--sm'), 'Újragenerálás'),
        el('button', { type: 'button', class: 'btn btn--ghost', 'data-action': 'gen-discard' }, 'Elvetés'))),
    el('section', { class: 'gen-plan__section gen-plan__section--notice' },
      el('div', { class: 'prompt-samples gen-plan__notice' },
        el('div', { class: 'prompt-samples__head' },
          el('p', { class: 'prompt-samples__title' }, icon('info', 'icon icon--sm'), 'Szimulált eredmény'),
          el('p', { class: 'field-help', text: 'A prototípusban nem fut valódi nyelvi modell: az Itinera előre elkészített mintákból válogatott az úti cél, a stílus, az érdeklődési körök és a tempó alapján. A végleges rendszerben itt egy LLM strukturált (JSON) válasza jelenik meg.' })))),
    el('section', { class: 'gen-plan__section' },
      el('h3', { class: 'section-title', style: 'margin-bottom:12px', text: 'Becsült költségek' }),
      el('div', { class: 'estimate' },
        el('ul', { class: 'estimate__rows' },
          plan.estimate.rows.map((r) => el('li', { class: 'estimate__row' }, el('span', {}, icon(r.icon), r.label), el('span', { text: formatMoney(r.amount, cur) }))),
          el('li', { class: 'estimate__row estimate__total' }, el('span', { text: 'Összesen' }), el('span', { text: formatMoney(total, cur) }))),
        el('div', { class: 'estimate__compare' },
          el('p', { class: 'estimate__compare-label', text: budget ? `Megadott keret: ${formatMoney(budget, cur)}` : 'Keret' }),
          budget ? budgetBar(total, budget) : null,
          compare,
          el('p', { class: 'field-help', text: 'Tájékoztató becslés átlagárakkal; a valós árak eltérhetnek.' })))),
    el('section', { class: 'gen-plan__section' },
      el('h3', { class: 'section-title', style: 'margin-bottom:6px', text: 'Napi bontás' }),
      el('p', { class: 'field-help', style: 'margin-bottom:16px', text: 'Mentés előtt bármelyik programot szerkesztheted, törölheted vagy átrendezheted.' }),
      Array.from({ length: days }, (_, i) => i + 1).map((d) => el('div', { class: 'gen-day' },
        el('div', { class: 'gen-day__head' },
          el('h4', { class: 'gen-day__title' }, `${d}. nap · ${t.dayTitles[d] || ''}`, el('small', { text: formatDate(dayDateISO(t, d), { weekday: true, year: false }) })),
          el('button', { type: 'button', class: 'btn btn--ghost btn--sm', 'data-action': 'act-add', 'data-ctx': 'draft', 'data-trip': 'draft', 'data-day': d }, icon('plus', 'icon icon--sm'), 'Program')),
        renderTimeline(t, d, 'draft', { compact: true })))),
    el('section', { class: 'gen-plan__section' },
      el('details', { class: 'json-details' },
        el('summary', {}, icon('chevron-down', 'icon icon--sm'), 'Strukturált válasz (JSON)'),
        el('p', { text: 'Ilyen formátumban érkezik a modell válasza, amelyet az alkalmazás a saját adatmodelljébe illeszt.' }),
        el('pre', { text: JSON.stringify(planToJson(plan), null, 2) })))));
  afterTimelineRender();
  watchGenNotice();
}

/** A „Szimulált eredmény” szakasz alsó szaggatott vonala az űrlap „Az utazás adatai” elválasztójával egy vonalban áll (csak kétoszlopos nézetben). */
function alignGenNotice() {
  const section = $('#gen-result .gen-plan__section--notice');
  const divider = $('#gen-form .gen-form__divider');
  if (!section || !divider || !divider.offsetParent) return;
  section.style.paddingTop = section.style.paddingBottom = divider.style.marginTop = '';
  if (getComputedStyle($('.gen-layout')).gridTemplateColumns.trim().split(/\s+/).length < 2) return;
  const d = divider.getBoundingClientRect();
  const target = d.top + d.height / 2 - section.getBoundingClientRect().top;
  // A doboz körüli függőleges térközt állítjuk (felül-alul egyformán, legalább 16 px).
  // Ha így sem fér el, az elválasztó csúszik lejjebb a vonalig.
  const border = parseFloat(getComputedStyle(section).borderBottomWidth) || 0;
  const pad = Math.max(16, (target - border - section.firstElementChild.offsetHeight) / 2);
  section.style.paddingTop = section.style.paddingBottom = `${pad}px`;
  const overflow = section.getBoundingClientRect().bottom - border / 2 - target - section.getBoundingClientRect().top;
  if (overflow > 0.5) divider.style.marginTop = `${(parseFloat(getComputedStyle(divider).marginTop) || 0) + overflow}px`;
}
function watchGenNotice() {
  alignGenNotice();
  if (ui.genNoticeObserver || typeof ResizeObserver === 'undefined') return;
  // Az űrlap méretváltozásakor (felismert adatok doboza, hibaüzenet, ablakméret) újraigazítjuk.
  ui.genNoticeObserver = new ResizeObserver(() => alignGenNotice());
  ui.genNoticeObserver.observe($('#gen-form'));
  ui.genNoticeObserver.observe($('#gen-result'));
}

function planToJson(plan) {
  const t = plan.trip;
  return {
    destination: t.destination, startDate: t.startDate, endDate: t.endDate, travelers: t.travelers,
    style: plan.input.style, pace: plan.input.pace, interests: plan.input.interests, currency: t.currency,
    days: Array.from({ length: tripDayCount(t) }, (_, i) => ({
      day: i + 1, date: dayDateISO(t, i + 1), title: t.dayTitles[i + 1] || '',
      activities: sortedDayItems(t, i + 1).map((a) => ({ time: a.time, title: a.title, location: a.location, category: a.category, durationMinutes: a.duration, estimatedCost: a.cost })),
    })),
    estimatedBudget: Object.fromEntries(plan.estimate.rows.map((r) => [r.key, r.amount]).concat([['total', plan.estimate.total]])),
  };
}

function renderGenLoading(stepIndex, stepMs) {
  const steps = ['Az igények értelmezése', 'Látnivalók és éttermek válogatása', 'A napi ritmus összeállítása', 'Költségek becslése'];
  const pathD = 'M10 100 C 90 20, 170 120, 250 60 S 390 10, 470 40';
  const plane = svgEl('use', { href: '#d-plane', x: -22, y: -22, width: 44, height: 44 });
  // Minden lépés egy negyeddel viszi előrébb a repülőt az útvonalon (az előző lépés végéről indul).
  const from = stepIndex / steps.length, to = (stepIndex + 1) / steps.length;
  const motion = svgEl('animateMotion', { dur: `${stepMs}ms`, fill: 'freeze', calcMode: 'linear', keyPoints: `${from};${to}`, keyTimes: '0;1', rotate: 'auto', path: pathD });
  const planeGroup = svgEl('g', { class: 'doodle' }, plane, motion);
  $('#gen-result').replaceChildren(el('div', { class: 'gen-loading', role: 'status' },
    svgEl('svg', { class: 'gen-loading__flight', viewBox: '0 0 480 120', 'aria-hidden': 'true' },
      svgEl('path', { class: 'gen-loading__path', d: pathD }),
      svgEl('circle', { class: 'gen-loading__dot', cx: 10, cy: 100, r: 5 }),
      svgEl('use', { href: '#d-pin', x: 456, y: 6, width: 28, height: 38, class: 'doodle' }),
      planeGroup),
    el('div', {}, el('p', { class: 'gen-loading__title', text: 'Készül az útiterv…' }), el('p', { class: 'gen-loading__sub', text: 'egy pillanat, és mutatjuk a terveket!' })),
    el('ol', { class: 'load-steps' }, steps.map((s, i) => el('li', { class: `load-step${i < stepIndex ? ' is-done' : i === stepIndex ? ' is-active' : ''}` },
      el('span', { class: 'load-step__icon' }, i < stepIndex ? icon('check') : i === stepIndex ? el('span', { class: 'spinner' }) : el('span', { class: 'load-step__dot' })),
      s))),
    el('div', { class: 'load-skeleton', 'aria-hidden': 'true' }, el('div', { class: 'skeleton' }), el('div', { class: 'skeleton' }), el('div', { class: 'skeleton' }))));
}

async function runGeneration(input, quick = false) {
  ui.genLoading = true;
  const btn = $('#gen-submit');
  setLoading(btn, true);
  const stepMs = prefersReducedMotion() ? 200 : quick ? 320 : 650;
  for (let i = 0; i < 4; i++) { renderGenLoading(i, stepMs); await sleep(stepMs); }
  ui.genDraft = generateItinerary(input, ui.genSeed++);
  ui.genLoading = false;
  setLoading(btn, false);
  renderGenResult();
  if (window.innerWidth < 1100 && !$('[data-view="generate"]').hidden) $('#gen-result').scrollIntoView({ behavior: prefersReducedMotion() ? 'auto' : 'smooth', block: 'start' });
  toast('Elkészült az útiterv. Nézd át, és mentsd el, ha tetszik.', 'ai');
}

function handleGenerate(e) {
  e.preventDefault();
  if (ui.genLoading) return;
  const form = $('#gen-form');
  const parsed = parseTravelRequest(form.elements.prompt.value);
  applyParsed(parsed, false);
  if (parsed.chips.length) showParsedChips(parsed);
  const input = readGenForm();
  if (showErrors(form, validateGen(input))) { toast('Ellenőrizd a kiemelt mezőket.', 'error'); return; }
  runGeneration(input);
}

function saveGeneratedPlan() {
  const plan = ui.genDraft;
  if (!plan) return;
  const t = plan.trip;
  if (!t.activities.length) { toast('Az útiterv üres. Adj hozzá legalább egy programot, vagy generáld újra.', 'error'); return; }
  const name = (t.name || '').trim() || `${t.destination} – útiterv`;
  const trip = {
    id: uid('trip'), name, destination: t.destination, country: t.country, destKey: t.destKey,
    startDate: t.startDate, endDate: t.endDate, type: t.type, travelers: t.travelers,
    budget: plan.input.budget || roundBudget(plan.estimate.total, t.currency), currency: t.currency,
    description: plan.summary, notes: 'Az útiterv az AI-generátorral készült (prototípus, szimulált eredmény). A helyszíneket és nyitvatartásokat indulás előtt érdemes ellenőrizni.',
    favorite: false, source: 'ai', createdAt: todayISO(), dayTitles: { ...t.dayTitles },
    activities: t.activities.map((a) => ({ ...a, id: uid('act') })), expenses: [], stays: [], transports: [], packing: [], shared: [],
  };
  state.trips.push(trip);
  ui.genDraft = null;
  ui.selectedDay[trip.id] = 1;
  saveState();
  navigate(`trip/${trip.id}/itinerary`);
  toast(`Mentve: ${trip.name}. Az útiterv mostantól szabadon szerkeszthető.`);
}

/* ---------- 12. Kedvencek, profil, téma, hitelesítés ---------- */
function renderFavorites() {
  $$('#fav-filter .segmented__btn').forEach((b) => {
    const active = b.dataset.favFilter === ui.favFilter;
    b.classList.toggle('is-active', active);
    b.setAttribute('aria-pressed', String(active));
  });
  const favTrips = state.trips.filter((t) => t.favorite).sort((a, b) => a.startDate.localeCompare(b.startDate));
  $('#fav-trips').replaceChildren(...(favTrips.length ? favTrips.map(tripCard)
    : [emptyState({ iconName: 'star', title: 'Még nincs kedvenc utazásod', text: 'Az utazáskártyák csillag ikonjával jelölheted meg a kedvenceidet.', compact: true })]));
  const keys = Object.keys(DESTINATIONS).filter((k) => ui.favFilter === 'all' || state.favorites.includes(k));
  $('#fav-destinations').replaceChildren(...(keys.length ? keys.map(inspoCard)
    : [emptyState({ iconName: 'heart', title: 'Még nincs kedvenc úti célod', text: 'Kattints a szív ikonra egy úti cél képén.', compact: true, action: { label: 'Összes úti cél', cls: 'btn--ghost', attrs: { 'data-action': 'fav-show-all' } } })]));
}

function renderProfile(params, { fresh } = {}) {
  const p = state.profile;
  $('#profile-avatar').textContent = initials(p.name);
  $('#profile-name').textContent = p.name;
  $('#profile-email').textContent = p.email;
  const since = parseDate(p.memberSince);
  $('#profile-since').textContent = since ? `Tag ${since.getFullYear()}. ${MONTHS[since.getMonth()]} óta` : '';
  const completed = state.trips.filter((t) => tripStatus(t) === 'completed');
  const stats = [
    ['Utazás összesen', state.trips.length],
    ['Bejárt ország', new Set(completed.map((t) => t.country).filter(Boolean)).size],
    ['Úton töltött nap', completed.reduce((s, t) => s + tripDayCount(t), 0)],
    ['Tervezett program', state.trips.reduce((s, t) => s + t.activities.length, 0)],
  ];
  $('#profile-stats').replaceChildren(...stats.flatMap(([k, v]) => [el('div', {}, el('dt', { text: k }), el('dd', { text: String(v) }))]));
  if (fresh !== false) fillProfileForm();
  $$('#theme-options [data-theme-option]').forEach((b) => b.setAttribute('aria-checked', String(b.dataset.themeOption === p.theme)));
}
function fillProfileForm() {
  const p = state.profile;
  const f = $('#profile-form');
  clearErrors(f);
  f.elements.name.value = p.name;
  f.elements.email.value = p.email;
  f.elements.homeCity.value = p.homeCity || '';
  f.elements.currency.value = p.currency;
  f.elements.style.value = p.style;
  f.elements.pace.value = p.pace;
  $$('[name="interests"]', f).forEach((c) => { c.checked = p.interests.includes(c.value); });
  f.elements.notifyReminders.checked = !!p.notifications.reminders;
  f.elements.notifyBudget.checked = !!p.notifications.budget;
  f.elements.notifyShared.checked = !!p.notifications.shared;
  f.elements.notifyNewsletter.checked = !!p.notifications.newsletter;
}
function handleProfileSubmit(e) {
  e.preventDefault();
  const f = e.currentTarget;
  const d = readForm(f);
  const errors = {};
  const email = (d.email || '').trim();
  if ((d.name || '').trim().split(/\s+/).filter(Boolean).length < 2) errors.name = 'Add meg a vezeték- és keresztnevedet.';
  if (!isValidEmail(email)) errors.email = 'Adj meg egy érvényes e-mail-címet.';
  else if (email.toLowerCase() !== state.profile.email.toLowerCase() && state.accounts.some((a) => a.email.toLowerCase() === email.toLowerCase())) errors.email = 'Ez az e-mail-cím már egy másik fiókhoz tartozik.';
  if (showErrors(f, errors)) return;
  const account = state.accounts.find((a) => a.email.toLowerCase() === state.profile.email.toLowerCase());
  Object.assign(state.profile, {
    name: d.name.trim(), email, homeCity: (d.homeCity || '').trim(),
    currency: CURRENCIES[d.currency] ? d.currency : 'HUF', style: TRAVEL_STYLES[d.style] ? d.style : 'culture',
    pace: PACES[d.pace] ? d.pace : 'balanced', interests: getAll(f, 'interests'),
    notifications: { reminders: !!d.notifyReminders, budget: !!d.notifyBudget, shared: !!d.notifyShared, newsletter: !!d.notifyNewsletter },
  });
  if (account) { account.email = email; account.name = state.profile.name; }
  setSession(email, !!storage.get(SESSION_KEY, 'local'));
  ui.genInitialized = false;
  commit();
  toast('A profilod mentve.');
}

function isDarkTheme() {
  const t = state.profile.theme;
  if (t === 'dark') return true;
  if (t === 'light') return false;
  return !!(window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches);
}
function applyTheme() {
  const t = state.profile.theme;
  if (t === 'light' || t === 'dark') document.documentElement.setAttribute('data-theme', t);
  else document.documentElement.removeAttribute('data-theme');
  updateThemeToggle();
}
function updateThemeToggle() {
  const btn = $('#theme-toggle');
  if (!btn) return;
  const dark = isDarkTheme();
  $('use', btn).setAttribute('href', dark ? '#i-sun' : '#i-moon');
  btn.setAttribute('aria-label', dark ? 'Világos mód bekapcsolása' : 'Sötét mód bekapcsolása');
  btn.dataset.tip = dark ? 'Világos mód' : 'Sötét mód';
}
function setTheme(theme) {
  state.profile.theme = theme;
  saveState();
  applyTheme();
  $$('#theme-options [data-theme-option]').forEach((b) => b.setAttribute('aria-checked', String(b.dataset.themeOption === theme)));
}

/* Munkamenet (demó) */
function getSession() { return storage.get(SESSION_KEY, 'local') || storage.get(SESSION_KEY, 'session'); }
function setSession(email, remember) {
  storage.remove(SESSION_KEY);
  storage.set(SESSION_KEY, { email }, remember ? 'local' : 'session');
}
function showAuth(mode = 'login') {
  $('#app').hidden = true;
  $('#auth-screen').hidden = false;
  $('#login-form').hidden = mode !== 'login';
  $('#register-form').hidden = mode !== 'register';
  $('#login-alert').hidden = true;
  document.title = mode === 'login' ? 'Bejelentkezés · Itinera' : 'Regisztráció · Itinera';
}
function enterApp() {
  $('#auth-screen').hidden = true;
  $('#app').hidden = false;
  ui.route = { name: null, params: {} };
  renderChrome();
  const hash = location.hash;
  if (!hash || hash === '#' || hash === '#/') navigate('dashboard', { replace: true });
  else handleRoute();
}
function loginWith(account, remember) {
  state.profile.name = account.name;
  state.profile.email = account.email;
  saveState();
  setSession(account.email, remember);
  enterApp();
}

async function handleLogin(e) {
  e.preventDefault();
  const form = e.currentTarget;
  const d = readForm(form);
  const alertBox = $('#login-alert');
  alertBox.hidden = true;
  const errors = {};
  if (!d.email.trim()) errors.email = 'Add meg az e-mail-címedet.';
  else if (!isValidEmail(d.email)) errors.email = 'Ez nem tűnik érvényes e-mail-címnek.';
  if (!d.password) errors.password = 'Add meg a jelszavadat.';
  if (showErrors(form, errors)) return;
  const btn = $('#login-submit');
  setLoading(btn, true);
  await sleep(prefersReducedMotion() ? 100 : 650);
  setLoading(btn, false);
  const account = state.accounts.find((a) => a.email.toLowerCase() === d.email.trim().toLowerCase());
  if (!account || account.hash !== passwordHash(d.password)) {
    alertBox.textContent = 'Hibás e-mail-cím vagy jelszó. A demófiókhoz használd a fenti adatokat.';
    alertBox.hidden = false;
    form.elements.password.setAttribute('aria-invalid', 'true');
    form.elements.password.focus();
    return;
  }
  form.reset();
  form.elements.remember.checked = true;
  loginWith(account, !!d.remember);
  toast(`Üdv újra, ${firstName(account.name)}!`);
}

function passwordStrength(pw) {
  let score = 0;
  if (pw.length >= 8) score++;
  if (/\d/.test(pw)) score++;
  if (/[a-z]/.test(pw) && /[A-Z]/.test(pw)) score++;
  if (/[^A-Za-z0-9]/.test(pw) || pw.length >= 12) score++;
  return pw ? Math.max(1, score) : 0;
}
function updateStrength() {
  const pw = $('#reg-password').value;
  const level = passwordStrength(pw);
  const box = $('#reg-strength');
  box.dataset.level = String(level);
  $('.strength__label', box).textContent = ['Adj meg egy jelszót', 'Gyenge', 'Közepes', 'Erős', 'Nagyon erős'][level];
}

async function handleRegister(e) {
  e.preventDefault();
  const form = e.currentTarget;
  const d = readForm(form);
  const errors = {};
  const email = (d.email || '').trim();
  if ((d.name || '').trim().split(/\s+/).filter(Boolean).length < 2) errors.name = 'Add meg a vezeték- és keresztnevedet.';
  if (!isValidEmail(email)) errors.email = 'Adj meg egy érvényes e-mail-címet.';
  else if (state.accounts.some((a) => a.email.toLowerCase() === email.toLowerCase())) errors.email = 'Ezzel az e-mail-címmel már van fiók. Jelentkezz be.';
  if ((d.password || '').length < 8) errors.password = 'A jelszó legalább 8 karakter legyen.';
  else if (!/\d/.test(d.password)) errors.password = 'A jelszóban legyen legalább egy szám.';
  if (!errors.password && d.password !== d.password2) errors.password2 = 'A két jelszó nem egyezik.';
  if (!d.terms) errors.terms = 'A regisztrációhoz el kell fogadnod az adatkezelési feltételeket.';
  if (showErrors(form, errors)) return;
  const btn = $('#register-submit');
  setLoading(btn, true);
  await sleep(prefersReducedMotion() ? 100 : 800);
  setLoading(btn, false);
  const account = { email, name: d.name.trim(), hash: passwordHash(d.password) };
  state.accounts.push(account);
  state.profile.memberSince = todayISO();
  form.reset();
  updateStrength();
  loginWith(account, true);
  toast(`Üdv az Itinerán, ${firstName(account.name)}! A fiókodat mintautazásokkal töltöttük fel.`);
}

function logout() {
  storage.remove(SESSION_KEY);
  closeMenus();
  closeSidebar();
  showAuth('login');
  toast('Sikeresen kijelentkeztél.', 'info');
}

/* ---------- 13. Eseménykezelés és indítás ---------- */
const ACTIONS = {
  /* Hitelesítés */
  'fill-demo': () => {
    const f = $('#login-form');
    f.elements.email.value = DEMO_EMAIL;
    f.elements.password.value = DEMO_PASSWORD;
    clearErrors(f);
    $('#login-alert').hidden = true;
  },
  'demo-login': () => {
    const account = state.accounts.find((a) => a.email === DEMO_EMAIL) || defaultAccounts()[0];
    if (!state.accounts.includes(account)) state.accounts.push(account);
    loginWith(account, true);
    toast(`Üdv, ${firstName(account.name)}! Demómódban vagy.`);
  },
  'toggle-password': (btn) => {
    const input = document.getElementById(btn.dataset.target);
    const show = input.type === 'password';
    input.type = show ? 'text' : 'password';
    btn.setAttribute('aria-pressed', String(show));
    btn.setAttribute('aria-label', show ? 'Jelszó elrejtése' : 'Jelszó megjelenítése');
    $('use', btn).setAttribute('href', show ? '#i-eye-off' : '#i-eye');
  },
  'open-forgot': () => {
    const f = $('#forgot-form');
    f.reset();
    clearErrors(f);
    f.elements.email.value = $('#login-email').value;
    openDialog('dlg-forgot');
  },
  'show-register': () => { showAuth('register'); $('#reg-name').focus(); },
  'show-login': () => { showAuth('login'); $('#login-email').focus(); },
  'open-terms': () => openDialog('dlg-terms', '.btn--primary'),
  'accept-terms': () => { $('#reg-terms').checked = true; showErrors($('#register-form'), {}); closeDialog('dlg-terms'); },
  logout: () => logout(),

  /* Keret */
  'open-sidebar': () => openSidebar(),
  'close-sidebar': () => closeSidebar(),
  'toggle-menu': (btn) => {
    const menu = document.getElementById(btn.dataset.menu);
    if (!menu) return;
    const open = menu.hidden;
    closeMenus(menu);
    menu.hidden = !open;
    btn.setAttribute('aria-expanded', String(open));
    if (open) { const first = menu.querySelector('.dropdown__item'); if (first) first.focus(); }
  },
  'toggle-theme': () => setTheme(isDarkTheme() ? 'light' : 'dark'),
  go: (btn) => navigate(btn.dataset.to),
  back: () => {
    const key = $('#trip-form').dataset.key;
    if (ui.route.name === 'trip-edit' && key && key !== 'new') navigate(`trip/${key}`);
    else goBack();
  },
  step: (btn) => {
    const input = document.getElementById(btn.dataset.target);
    const min = Number(input.min || 1), max = Number(input.max || 99);
    input.value = clamp((Number(input.value) || min) + Number(btn.dataset.step), min, max);
    input.dispatchEvent(new Event('input', { bubbles: true }));
  },

  /* Utazások */
  'new-trip': () => navigate('trips/new'),
  'new-trip-dest': (btn) => { ui.pendingPrefill = { destKey: btn.dataset.key }; navigate('trips/new'); },
  'open-trip': (btn) => navigate(`trip/${btn.dataset.id}`),
  'edit-trip': (btn) => navigate(`trip/${btn.dataset.id}/edit`),
  'delete-trip': (btn) => deleteTrip(btn.dataset.id),
  'duplicate-trip': (btn) => duplicateTrip(btn.dataset.id),
  'toggle-trip-fav': (btn) => {
    const trip = getTrip(btn.dataset.id);
    if (!trip) return;
    trip.favorite = !trip.favorite;
    commit();
    toast(trip.favorite ? `„${trip.name}” bekerült a kedvencek közé.` : `„${trip.name}” kikerült a kedvencek közül.`, 'info');
  },
  'reset-trip-filters': () => { ui.tripFilter = 'all'; ui.tripSearch = ''; renderTrips(); },
  'share-trip': (btn) => { const t = getTrip(btn.dataset.id); if (t) openShareDialog(t); },
  'share-remove': (btn) => {
    const trip = getTrip(ui.shareTripId);
    if (!trip) return;
    const person = trip.shared.find((p) => p.email === btn.dataset.email);
    trip.shared = trip.shared.filter((p) => p.email !== btn.dataset.email);
    commit();
    renderShareList(trip);
    if (person) toast(`${person.name} hozzáférése visszavonva.`, 'info');
  },
  'copy-share-link': () => {
    const input = $('#share-link-input');
    const fallback = () => { input.focus(); input.select(); toast('A link kijelölve: másold ki a Ctrl+C (⌘C) billentyűkkel.', 'info'); };
    if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(input.value).then(() => toast('Link a vágólapra másolva.'), fallback);
    else fallback();
  },
  'print-trip': (btn) => { const t = getTrip(btn.dataset.id); if (t) { buildPrintSheet(t); openDialog('dlg-print', '[data-action="do-print"]'); } },
  'do-print': () => { try { window.print(); } catch (err) { toast('A nyomtatás ebben a környezetben nem érhető el.', 'error'); } },
  'open-next-packing': () => {
    const g = tripsByStatus();
    const t = g.ongoing[0] || g.upcoming[0];
    if (t) navigate(`trip/${t.id}/packing`);
    else toast('Nincs közelgő utazás, amihez csomagolni kellene.', 'info');
  },

  /* Napi útiterv */
  'select-day': (btn) => { ui.selectedDay[btn.dataset.trip] = Number(btn.dataset.day); renderCurrent(); },
  'act-add': (btn) => { const ctx = resolveCtx(btn); if (ctx) openActivityDialog(ctx, null, Number(btn.dataset.day) || 1); },
  'act-edit': (btn) => {
    const ctx = resolveCtx(btn);
    const a = ctx && ctx.trip.activities.find((x) => x.id === btn.dataset.id);
    if (a) openActivityDialog(ctx, a);
  },
  'act-delete': (btn) => { const ctx = resolveCtx(btn); if (ctx) deleteActivity(ctx, btn.dataset.id); },
  'act-up': (btn) => moveByButton(btn, -1),
  'act-down': (btn) => moveByButton(btn, 1),

  /* Logisztika */
  'stay-add': (btn) => openStayDialog(getTrip(btn.dataset.trip)),
  'stay-edit': (btn) => { const t = getTrip(btn.dataset.trip); const s = t && t.stays.find((x) => x.id === btn.dataset.id); if (s) openStayDialog(t, s); },
  'stay-delete': (btn) => { const t = getTrip(btn.dataset.trip); if (t) removeWithUndo(t.stays, btn.dataset.id, (s) => s.name); },
  'transport-add': (btn) => openTransportDialog(getTrip(btn.dataset.trip), null, 'journey'),
  'transport-add-local': (btn) => openTransportDialog(getTrip(btn.dataset.trip), null, 'local'),
  'transport-edit': (btn) => { const t = getTrip(btn.dataset.trip); const x = t && t.transports.find((i) => i.id === btn.dataset.id); if (x) openTransportDialog(t, x); },
  'transport-delete': (btn) => { const t = getTrip(btn.dataset.trip); if (t) removeWithUndo(t.transports, btn.dataset.id, (x) => `${x.from} → ${x.to}`); },
  'save-notes': (btn) => {
    const t = getTrip(btn.dataset.trip);
    if (!t) return;
    t.notes = $('#trip-notes').value.trim();
    commit();
    toast('Megjegyzések mentve.');
  },

  /* Költségvetés */
  'expense-add': (btn) => openExpenseDialog(getTrip(btn.dataset.trip)),
  'expense-edit': (btn) => { const t = getTrip(btn.dataset.trip); const x = t && t.expenses.find((i) => i.id === btn.dataset.id); if (x) openExpenseDialog(t, x); },
  'expense-delete': (btn) => { const t = getTrip(btn.dataset.trip); if (t) removeWithUndo(t.expenses, btn.dataset.id, (x) => x.title); },
  'budget-filter': (btn) => { ui.budgetFilter = btn.dataset.filter; renderCurrent(); },

  /* Térkép */
  'map-day': (btn) => { ui.mapDay[btn.dataset.trip] = Number(btn.dataset.day); ui.mapSelected[btn.dataset.trip] = null; renderCurrent(); },
  'map-select': (btn) => { ui.mapSelected[btn.dataset.trip] = btn.dataset.id; renderCurrent(); },
  'goto-activity': (btn) => {
    const t = getTrip(btn.dataset.trip);
    const a = t && t.activities.find((x) => x.id === btn.dataset.id);
    if (!a) return;
    ui.selectedDay[t.id] = a.day;
    ui.highlightId = a.id;
    navigate(`trip/${t.id}/itinerary`);
  },

  /* Csomaglista */
  'packing-delete': (btn) => { const t = getTrip(btn.dataset.trip); if (t) removeWithUndo(t.packing, btn.dataset.id, (p) => p.label); },
  'packing-suggest': async (btn) => {
    const t = getTrip(btn.dataset.trip);
    if (!t) return;
    setLoading(btn, true);
    await sleep(prefersReducedMotion() ? 100 : 900);
    const items = suggestPacking(t);
    t.packing.push(...items);
    commit();
    toast(items.length ? `${items.length} javasolt tétel került a listára (szimulált AI-javaslat).` : 'A lista már tartalmazza a javasolt tételeket.', 'ai');
  },

  /* Generátor */
  'use-example': (btn) => {
    const f = $('#gen-form');
    f.elements.prompt.value = btn.dataset.example;
    ['destination', 'startDate', 'endDate', 'budget'].forEach((k) => { f.elements[k].value = ''; });
    const p = parseTravelRequest(btn.dataset.example);
    applyParsed(p, true);
    showParsedChips(p);
  },
  'parse-prompt': () => {
    const p = parseTravelRequest($('#gen-prompt').value);
    applyParsed(p, true);
    showParsedChips(p);
  },
  'gen-save': () => saveGeneratedPlan(),
  'gen-regenerate': () => { if (ui.genDraft && !ui.genLoading) runGeneration(ui.genDraft.input, true); },
  'gen-discard': () => { ui.genDraft = null; renderGenResult(); toast('Az útitervet elvetetted.', 'info'); },
  'plan-dest': (btn) => { ui.pendingPrefill = { destKey: btn.dataset.key }; navigate('generate'); },

  /* Kedvencek, profil */
  'toggle-fav-dest': (btn) => {
    const key = btn.dataset.key;
    const on = !state.favorites.includes(key);
    state.favorites = on ? [...state.favorites, key] : state.favorites.filter((k) => k !== key);
    commit();
    toast(on ? `${DESTINATIONS[key].name} bekerült a kedvenc úti célok közé.` : `${DESTINATIONS[key].name} kikerült a kedvencek közül.`, 'info');
  },
  'fav-show-all': () => { ui.favFilter = 'all'; renderFavorites(); },
  'reset-profile-form': () => { fillProfileForm(); toast('A módosításokat elvetettük.', 'info'); },
  'reset-demo': async () => {
    const ok = await confirmDialog({ title: 'Visszaállítod a mintaadatokat?', message: 'Az összes utazás, program és kiadás a kezdeti mintaállapotra áll vissza. A profilod megmarad.', confirmLabel: 'Visszaállítás', danger: true });
    if (!ok) return;
    const seed = createSeedState();
    state.trips = seed.trips;
    state.favorites = seed.favorites;
    ui.genDraft = null;
    commit();
    toast('A mintaadatok visszaálltak.');
  },
};

function moveByButton(btn, delta) {
  const ctx = resolveCtx(btn);
  if (!ctx) return;
  const a = ctx.trip.activities.find((x) => x.id === btn.dataset.id);
  if (!a) return;
  const idx = sortedDayItems(ctx.trip, a.day).indexOf(a);
  if (moveActivity(ctx.trip, a.id, idx + delta)) {
    afterCtxChange(ctx);
    const again = document.querySelector(`[data-action="${btn.dataset.action}"][data-id="${a.id}"]:not(:disabled)`)
      || document.querySelector(`[data-action="act-edit"][data-id="${a.id}"]`);
    if (again) again.focus();
  }
}

function handleClick(e) {
  const target = e.target;
  if (!(target instanceof Element)) return;
  if (target.matches('dialog.modal')) { closeDialog(target); return; }
  if (target.closest('[data-close]')) { closeDialog(target.closest('dialog')); return; }
  if (!target.closest('.menu-wrap')) closeMenus();
  const btn = target.closest('[data-action]');
  if (!btn || btn.disabled) return;
  const handler = ACTIONS[btn.dataset.action];
  if (!handler) return;
  if (btn.tagName === 'A') e.preventDefault();
  if (btn.closest('.dropdown')) closeMenus();
  handler(btn, e);
}

function handleKeydown(e) {
  if (e.key === 'Escape') {
    if ($$('.dropdown').some((d) => !d.hidden)) closeMenus();
    closeSidebar();
  }
  if ((e.key === 'Enter' || e.key === ' ') && e.target instanceof Element
    && e.target.matches('[data-action]:not(button):not(a):not(input):not(select):not(textarea)')) {
    e.preventDefault();
    e.target.dispatchEvent(new MouseEvent('click', { bubbles: true }));
  }
}

/* Húzd és ejtsd a napon belüli átrendezéshez */
function bindDragAndDrop() {
  const clear = () => $$('.tl-item.drop-before, .tl-item.drop-after, .tl-item.is-dragging').forEach((n) => n.classList.remove('drop-before', 'drop-after', 'is-dragging'));
  document.addEventListener('dragstart', (e) => {
    const item = e.target instanceof Element && e.target.closest('[data-drag-id]');
    if (!item) return;
    ui.drag = { id: item.dataset.dragId, ctx: item.dataset.ctx, trip: item.dataset.trip, day: item.dataset.day };
    item.classList.add('is-dragging');
    e.dataTransfer.effectAllowed = 'move';
    try { e.dataTransfer.setData('text/plain', item.dataset.dragId); } catch (err) { /* nem kötelező */ }
  });
  const sameList = (item) => item && ui.drag && item.dataset.day === ui.drag.day && item.dataset.ctx === ui.drag.ctx && item.dataset.trip === ui.drag.trip;
  document.addEventListener('dragover', (e) => {
    const item = e.target instanceof Element && e.target.closest('[data-drag-id]');
    if (!sameList(item)) return;
    e.preventDefault();
    const rect = item.getBoundingClientRect();
    const after = e.clientY > rect.top + rect.height / 2;
    $$('.tl-item.drop-before, .tl-item.drop-after').forEach((n) => { if (n !== item) n.classList.remove('drop-before', 'drop-after'); });
    item.classList.toggle('drop-after', after);
    item.classList.toggle('drop-before', !after);
  });
  document.addEventListener('drop', (e) => {
    const item = e.target instanceof Element && e.target.closest('[data-drag-id]');
    if (!sameList(item)) return;
    e.preventDefault();
    const ctx = resolveCtx(item);
    const siblings = $$(':scope > [data-drag-id]', item.parentElement);
    const from = siblings.findIndex((n) => n.dataset.dragId === ui.drag.id);
    let to = siblings.indexOf(item) + (item.classList.contains('drop-after') ? 1 : 0);
    if (from < to) to--;
    const id = ui.drag.id;
    ui.drag = null;
    clear();
    if (ctx && moveActivity(ctx.trip, id, to)) { afterCtxChange(ctx); toast('A programok sorrendje frissült.'); }
  });
  document.addEventListener('dragend', () => { ui.drag = null; clear(); });
}

function buildStaticControls() {
  $$('.currency-select').forEach((s) => fillSelect(s, Object.entries(CURRENCIES)));
  fillSelect($('#gen-currency'), Object.keys(CURRENCIES).map((c) => [c, c]));
  fillSelect($('#tf-type'), Object.entries(TRIP_TYPES));
  fillSelect($('#af-duration'), DURATIONS.map((d) => [String(d), formatDuration(d)]));
  fillSelect($('#af-category'), Object.entries(ACTIVITY_CATEGORIES).map(([k, c]) => [k, c.label]));
  fillSelect($('#ef-category'), Object.entries(EXPENSE_CATEGORIES).map(([k, c]) => [k, c.label]));
  fillSelect($('#trf-type'), Object.entries(TRANSPORT_TYPES).map(([k, c]) => [k, c.label]));
  fillSelect($('#pf-style'), Object.entries(TRAVEL_STYLES).map(([k, s]) => [k, s.label]));
  fillSelect($('#pf-pace'), Object.entries(PACES).map(([k, p]) => [k, `${p.label} – ${p.desc.toLowerCase()}`]));
  $('#destination-suggestions').replaceChildren(...[...Object.values(DESTINATIONS).map((d) => d.name), ...EXTRA_DESTINATION_SUGGESTIONS].map((n) => el('option', { value: n })));

  const chip = (type, name, value, label, iconName) => el('label', { class: 'chip-option' },
    el('input', { type, name, value }), el('span', {}, iconName ? icon(iconName) : null, label));
  $('#gen-styles').replaceChildren(...Object.entries(TRAVEL_STYLES).map(([k, s]) => chip('radio', 'style', k, s.label, s.icon)));
  $('#gen-interests').replaceChildren(...Object.entries(INTERESTS).map(([k, l]) => chip('checkbox', 'interests', k, l)));
  $('#pf-interests').replaceChildren(...Object.entries(INTERESTS).map(([k, l]) => chip('checkbox', 'interests', k, l)));
  $('#gen-pace').replaceChildren(...Object.entries(PACES).map(([k, p]) => el('label', { class: 'pace-option' },
    el('input', { type: 'radio', name: 'pace', value: k }),
    el('span', { class: 'pace-option__card' },
      el('span', { class: 'pace-option__dots', 'aria-hidden': 'true' }, [1, 2, 3].map((i) => el('i', { class: i <= p.dots ? 'on' : '' }))),
      el('strong', { text: p.label }), el('small', { text: p.desc })))));

  /* Hibaüzenetek összekötése a mezőkkel (akadálymentesség) */
  $$('form').forEach((form) => {
    $$('[data-error-for]', form).forEach((p) => {
      const input = form.elements[p.dataset.errorFor];
      p.id = `${form.id}-${p.dataset.errorFor}-error`;
      if (input instanceof Element) input.setAttribute('aria-describedby', p.id);
    });
  });
}

function bindEvents() {
  document.addEventListener('click', handleClick);
  document.addEventListener('keydown', handleKeydown);
  window.addEventListener('hashchange', handleRoute);

  /* Képek: sikertelen betöltésnél színátmenetes tartalék a helynévvel */
  document.addEventListener('error', (e) => {
    const img = e.target;
    if (img instanceof HTMLImageElement && img.parentElement && img.parentElement.classList.contains('media')) {
      img.parentElement.classList.add('media--fallback');
      img.remove();
    }
  }, true);

  /* Hibajelzés törlése gépeléskor */
  document.addEventListener('input', (e) => {
    const t = e.target;
    if (!(t instanceof Element) || !t.form || !t.name) return;
    if (t.getAttribute('aria-invalid') === 'true') {
      t.removeAttribute('aria-invalid');
      const p = t.form.querySelector(`[data-error-for="${t.name}"]`);
      if (p) p.textContent = '';
    }
  });

  $('#login-form').addEventListener('submit', handleLogin);
  $('#register-form').addEventListener('submit', handleRegister);
  $('#reg-password').addEventListener('input', updateStrength);
  $('#forgot-form').addEventListener('submit', (e) => {
    e.preventDefault();
    const f = e.currentTarget;
    if (showErrors(f, isValidEmail(f.elements.email.value) ? {} : { email: 'Adj meg egy érvényes e-mail-címet.' })) return;
    closeDialog('dlg-forgot');
    toast('Ha létezik fiók ezzel a címmel, elküldtük a jelszó-visszaállító linket. (Szimuláció: e-mail nem megy ki.)', 'info', { duration: 6500 });
  });

  $('#trip-form').addEventListener('submit', handleTripFormSubmit);
  $('#trip-form').addEventListener('input', () => updateTripPreview());
  $('#trip-form').addEventListener('change', () => updateTripPreview());
  $('#gen-form').addEventListener('submit', handleGenerate);
  $('#profile-form').addEventListener('submit', handleProfileSubmit);
  $('#share-form').addEventListener('submit', handleShareSubmit);

  $('#trip-search').addEventListener('input', debounce((e) => { ui.tripSearch = e.target.value; renderTrips(); }, 120));
  $('#trip-sort').addEventListener('change', (e) => { ui.tripSort = e.target.value; renderTrips(); });
  $('#trip-filter').addEventListener('click', (e) => {
    const b = e.target.closest('[data-filter]');
    if (b) { ui.tripFilter = b.dataset.filter; renderTrips(); }
  });
  $('#fav-filter').addEventListener('click', (e) => {
    const b = e.target.closest('[data-fav-filter]');
    if (b) { ui.favFilter = b.dataset.favFilter; renderFavorites(); }
  });
  $('#theme-options').addEventListener('click', (e) => {
    const b = e.target.closest('[data-theme-option]');
    if (b) setTheme(b.dataset.themeOption);
  });
  $('#td-tabs').addEventListener('click', (e) => {
    const tab = e.target.closest('[data-tab]');
    if (tab && ui.route.params.id) navigate(`trip/${ui.route.params.id}/${tab.dataset.tab}`);
  });
  $('#td-tabs').addEventListener('keydown', (e) => {
    if (e.key !== 'ArrowRight' && e.key !== 'ArrowLeft') return;
    const tabs = $$('#td-tabs .tab');
    const i = tabs.indexOf(document.activeElement);
    if (i < 0) return;
    const next = tabs[(i + (e.key === 'ArrowRight' ? 1 : tabs.length - 1)) % tabs.length];
    next.focus();
    next.click();
  });
  $('#budget-trip-select').addEventListener('change', (e) => { ui.budgetFilter = 'all'; navigate(`budget/${e.target.value}`); });
  $('#map-trip-select').addEventListener('change', (e) => navigate(`map/${e.target.value}`));

  /* Dinamikus elemek: csomaglista */
  document.addEventListener('submit', (e) => {
    if (e.target.id !== 'packing-form') return;
    e.preventDefault();
    const form = e.target;
    const trip = getTrip(form.dataset.trip);
    const label = form.elements.label.value.trim();
    if (!trip) return;
    if (!label) { form.elements.label.setAttribute('aria-invalid', 'true'); form.elements.label.focus(); toast('Írd be a tétel nevét.', 'error'); return; }
    if (trip.packing.some((p) => normalize(p.label) === normalize(label))) { toast('Ez a tétel már szerepel a listán.', 'info'); return; }
    trip.packing.push({ id: uid('pk'), label, group: PACKING_GROUPS[form.elements.group.value] ? form.elements.group.value : 'other', done: false, ai: false });
    commit();
    const input = $('#pk-label');
    if (input) input.focus();
  });
  document.addEventListener('change', (e) => {
    const cb = e.target;
    if (!(cb instanceof HTMLInputElement) || !cb.dataset.packId) return;
    const trip = getTrip(cb.dataset.trip);
    const item = trip && trip.packing.find((p) => p.id === cb.dataset.packId);
    if (!item) return;
    item.done = cb.checked;
    ui.focusPackId = item.id;
    commit();
  });

  bindDragAndDrop();

  if (window.matchMedia) {
    const mq = window.matchMedia('(prefers-color-scheme: dark)');
    const onChange = () => updateThemeToggle();
    if (mq.addEventListener) mq.addEventListener('change', onChange); else if (mq.addListener) mq.addListener(onChange);
  }
}

function init() {
  state = normalizeState(storage.get(STORAGE_KEY)) || createSeedState();
  saveState();
  applyTheme();
  buildStaticControls();
  bindEvents();
  const session = getSession();
  if (session && state.accounts.some((a) => a.email.toLowerCase() === String(session.email || '').toLowerCase())) enterApp();
  else { storage.remove(SESSION_KEY); showAuth('login'); }
}

document.addEventListener('DOMContentLoaded', init);
