// Mintaszövegek és a mezőkitöltés helyi szabályai az Itinera mockup alapján.
import { formatTripMoney } from '../utils/money.ts';
import { normalizeText } from '../utils/destinationInsights.ts';

export const DEFAULT_PROMPT = "Tervezz nekem egy ötnapos római utazást két főre, közepes költségkerettel. Szeretjük a történelmet, a hangulatos éttermeket és a kevésbé turistás helyeket.";

export const SAMPLES = [
  {
    "label": "Romantikus Párizs",
    "prompt": "Romantikus, négynapos párizsi hétvége kettesben júniusban. Szeretjük a múzeumokat és a jó bisztrókat, a tempó legyen laza."
  },
  {
    "label": "Gasztro Barcelona",
    "prompt": "Hatnapos gasztrotúra Barcelonában négy főre augusztusban. Tapas, piacok, egy kis tengerpart és éjszakai élet is férjen bele."
  },
  {
    "label": "Aktív Alpok",
    "prompt": "Aktív, ötnapos kirándulás a svájci Alpokba három főre. Túrázás, kilátópontok, intenzív tempó, magasabb költségkerettel."
  },
  {
    "label": "Lisszabon kevésből",
    "prompt": "Olcsó, négynapos lisszaboni utazás egyedül tavasszal. Rejtett helyek, fotózás és helyi ételek érdekelnek."
  }
];

const MONTHS = ['január', 'február', 'március', 'április', 'május', 'június', 'július', 'augusztus', 'szeptember', 'október', 'november', 'december'];

const RATES_TO_HUF = { HUF: 1, EUR: 395, USD: 365, GBP: 465, CHF: 420 };

export const TRAVEL_STYLES = {
  relax: { label: 'Pihenős', icon: 'coffee', tripType: 'beach' },
  culture: { label: 'Kulturális', icon: 'landmark', tripType: 'culture' },
  food: { label: 'Gasztronómiai', icon: 'utensils', tripType: 'food' },
  adventure: { label: 'Kalandos', icon: 'leaf', tripType: 'nature' },
  romantic: { label: 'Romantikus', icon: 'heart', tripType: 'romantic' },
};

export const INTERESTS = {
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
export function interestChipClass(key) {
  const n = Object.keys(INTERESTS).indexOf(key) + 1;
  const tone = n % 3 === 0 ? 'sky' : n % 2 === 0 ? 'rose' : 'mustard';
  return `chip chip--interest chip--${tone}${n % 2 === 0 ? ' chip--tilt-right' : ''}`;
}

export const PACES = {
  relaxed: { label: 'Laza', desc: 'Napi 2–3 program, sok szabadidő', dots: 1 },
  balanced: { label: 'Kiegyensúlyozott', desc: 'Napi 3–4 program, szünetekkel', dots: 2 },
  intense: { label: 'Intenzív', desc: 'Napi 5–6 program, korai kezdés', dots: 3 },
};

const DESTINATIONS = {
  rome: {
    name: 'Róma', country: 'Olaszország',
    match: /\b(rom(a|aba|aban|abol|at|ai|aig|ara)|rome)\b/,
  },
  paris: {
    name: 'Párizs', country: 'Franciaország',
    match: /\b(parizs\w*|paris)\b/,
  },
  barcelona: {
    name: 'Barcelona', country: 'Spanyolország',
    match: /\bbarcelon\w*/,
  },
  amalfi: {
    name: 'Amalfi-part', country: 'Olaszország',
    match: /\b(amalfi\w*|positano\w*|sorrent\w*|ravello\w*)/,
  },
  alps: {
    name: 'Svájci Alpok', country: 'Svájc',
    match: /\b(alpok\w*|alpesi|alps|zermatt\w*|svajc\w*|matterhorn)/,
  },
  lisbon: {
    name: 'Lisszabon', country: 'Portugália',
    match: /\b(lisszabon\w*|lisbon\w*|lisboa)/,
  },
  prague: {
    name: 'Prága', country: 'Csehország',
    match: /\b(praga\w*|praha|prague)/,
  },
  venice: {
    name: 'Velence', country: 'Olaszország',
    match: /\b(velenc\w*|venezia|venice)/,
  },
  santorini: {
    name: 'Szantorini', country: 'Görögország',
    match: /\b(szantorin\w*|santorin\w*)/,
  },
  cinque: {
    name: 'Cinque Terre', country: 'Olaszország',
    match: /\b(cinque terre|manarola|vernazza)/,
  },
};

function normalize(str) {
  return String(str || '').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '');
}
const pad = (value) => String(value).padStart(2, '0');

export function parseDate(str) {
  const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(String(str || ''));
  if (!m) return null;
  const d = new Date(+m[1], +m[2] - 1, +m[3]);
  return Number.isNaN(d.getTime()) || d.getMonth() !== +m[2] - 1 ? null : d;
}
export function toISODate(d) { return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`; }
function today() { const n = new Date(); return new Date(n.getFullYear(), n.getMonth(), n.getDate()); }

export function addDays(d, n) { const r = new Date(d); r.setDate(r.getDate() + n); return r; }
export function diffDays(a, b) {
  return Math.round((Date.UTC(b.getFullYear(), b.getMonth(), b.getDate()) - Date.UTC(a.getFullYear(), a.getMonth(), a.getDate())) / 86400000);
}

const clamp = (value, min, max) => Math.min(max, Math.max(min, value));

function convertMoney(amount, from, to) {
  if (from === to) return Number(amount) || 0;
  const huf = (Number(amount) || 0) * (RATES_TO_HUF[from] || 1);
  return huf / (RATES_TO_HUF[to] || 1);
}
export function roundBudget(amount, currency) {
  return currency === 'HUF' ? Math.round(amount / 5000) * 5000 : Math.round(amount / 50) * 50;
}

/* Úti célok */
function findDestination(text, destinations) {
  const n = normalize(text);
  if (!n.trim()) return null;
  const query = normalizeText(text);
  const matches = destinations.filter(({ imageRef }) => imageRef?.trim()).map((destination) => {
    const labels = [destination.name, destination.slug].map(normalizeText);
    const length = Math.max(0, ...labels.filter((label) => label && new RegExp(
      `(?:^| )${label}(?:ban|ben|ba|be|bol|ra|re|rol|nal|nel|hoz|hez|on|en|n|t|i)?(?= |$)`,
    ).test(query)).map((label) => label.length));
    return { destination, length };
  }).filter(({ length }) => length > 0).sort((a, b) => b.length - a.length);
  if (matches.length && matches[0].length !== matches[1]?.length) return matches[0].destination;
  return Object.values(DESTINATIONS).find((destination) => destination.match.test(n)) ?? null;
}

/* Helyi felismerés az űrlap gyors kitöltéséhez. */
const NUM_WORDS = { egy: 1, ket: 2, ketto: 2, harom: 3, negy: 4, ot: 5, hat: 6, het: 7, nyolc: 8, kilenc: 9, tiz: 10, tizenegy: 11, tizenket: 12, tizenketto: 12, tizennegy: 14 };
const NUM_RE = '(\\d{1,2}|tizenegy|tizenketto|tizenket|tizennegy|egy|ketto|ket|harom|negy|ot|hat|het|nyolc|kilenc|tiz)';
const MONTH_KEYS = ['januar', 'februar', 'marcius', 'aprilis', 'majus', 'junius', 'julius', 'augusztus', 'szeptember', 'oktober', 'november', 'december'];
const toNum = (w) => (/^\d+$/.test(w) ? Number(w) : NUM_WORDS[w] || null);

const INTEREST_RULES = {
  history: /tortenel|okor|romok|kozepkor/,
  art: /muzeum|muvesz|galeri|kiallit/,
  food: /etterem|ettermek|gasztro|\betel|tapas|bisztro|\bbor(?:t|ok)?\b|kave|piac|konyha|\b(?:ebed|vacsora|reggeli)|kostol/,
  hidden: /kevesbe turistas|rejtett|eldugott|nem turistas|kevesbe ismert|helyi (?:kedvenc|hely)/,
  architecture: /epitesz|templom|katedral|gaudi|palota|ovaros/,
  nature: /termeszet|\btura|turaz|hegy|kirandul|\b(?:teli|erdei|hegyi) set|\berdo|tengerszem|\bsi(?:el|paly)/,
  beach: /tengerpart|strand|furdes|tenger\b/,
  shopping: /vasarl|shopping|butik/,
  nightlife: /ejszakai|buli|koktel|\bbar(?:ok)?\b/,
  photo: /foto|kilato|naplemente|panoram/,
};

const STYLE_RULES = [
  ['romantic', /romantik|naszut|evfordulo|kettesben/],
  ['food', /gasztro|kulinar/],
  ['adventure', /kaland|aktiv|turaz|\bturak?\b/],
  ['relax', /pihen|lazit|wellness|\bkonnyu (?:teli |erdei |hegyi )?set/],
  ['culture', /kultur|tortenel|muzeum/],
];

function styleFromInterests(interests) {
  if (interests.includes('nature')) return 'adventure';
  if (interests.some((key) => ['history', 'art', 'architecture'].includes(key))) return 'culture';
  if (interests.includes('food')) return 'food';
  if (interests.includes('beach')) return 'relax';
  return undefined;
}

function readPreferences(text) {
  const clauses = normalize(text).replace(/\bnem csak\b/g, '').split(/[.!?;,:\n]+|\b(?:de|viszont|inkabb)\b/);
  const negative = /\b(?:nem|nelkul|kerul\w*|kihagy\w*|semmi)\b/;
  const positive = clauses.filter((clause) => !negative.test(clause) || /nem turistas/.test(clause));
  const excluded = clauses.filter((clause) => negative.test(clause) && !/nem turistas/.test(clause));
  const matchingInterests = (parts) => Object.entries(INTEREST_RULES)
    .filter(([, rule]) => parts.some((part) => rule.test(part))).map(([key]) => key);
  const interests = matchingInterests(positive);
  const style = STYLE_RULES.find(([, rule]) => positive.some((part) => rule.test(part)))?.[0]
    ?? styleFromInterests(interests);
  const excludedInterests = matchingInterests(excluded.map((clause) => clause.replace(/\bsi(?:el|paly)\w*/g, '')));
  return { style, interests, excludedInterests };
}

/** A katalógus leírásából javasol értékeket a szövegben meg nem adott mezőkhöz. */
export function catalogPreferences(parsed, destination) {
  const catalog = readPreferences(destination?.tagline ?? '');
  const interests = catalog.interests.filter((key) => !parsed.excludedInterests.includes(key));
  return {
    style: parsed.style ? undefined : styleFromInterests(interests),
    interests: parsed.interests.length ? [] : interests,
  };
}

const monthNamesPattern = MONTH_KEYS.join('|');
const calendarDatePattern = `\\b(?:(?<year>\\d{4})\\.\\s*)?(?<month>${monthNamesPattern}|\\d{1,2}\\.)\\s*(?<day>\\d{1,2})`;
const dateRangePattern = new RegExp(
  `${calendarDatePattern}\\.?\\s*[-–—−]\\s*`
  + `(?:(?<endYear>\\d{4})\\.\\s*)?(?:(?<endMonth>${monthNamesPattern}|\\d{1,2}\\.)\\s*)?(?<endDay>\\d{1,2})\\b`,
);
const isoRangePattern = /\b(?<year>\d{4})-(?<month>\d{2})-(?<day>\d{2})\s*[-–—−]\s*(?<endYear>\d{4})-(?<endMonth>\d{2})-(?<endDay>\d{2})\b/;
const startDatePattern = new RegExp(`${calendarDatePattern}\\.?\\s*[-–—−]?\\s*tol\\b`);

function readDateRange({ year, month, day, endYear, endMonth, endDay }, duration = 4) {
  const monthNumber = (value) => /^\d/.test(value) ? parseInt(value, 10) : MONTH_KEYS.indexOf(value) + 1;
  const startMonth = monthNumber(month);
  const lastMonth = endMonth ? monthNumber(endMonth) : startMonth;
  const now = today();
  const startYear = year ? Number(year) : now.getFullYear()
    + Number(startMonth < now.getMonth() + 1 || (startMonth === now.getMonth() + 1 && Number(day) < now.getDate()));
  const lastYear = endYear ? Number(endYear) : startYear + Number(lastMonth < startMonth);
  const startDate = `${startYear}-${pad(startMonth)}-${pad(day)}`;
  const start = parseDate(startDate);
  if (!start) return null;
  if (!endDay) return { startDate, endDate: toISODate(addDays(start, duration - 1)) };
  const endDate = `${lastYear}-${pad(lastMonth)}-${pad(endDay)}`;
  const end = parseDate(endDate);
  if (!end || end < start) return null;
  return { startDate, endDate };
}

/**
 * @param {string} text
 * @param {import('../api/destinations.ts').Destination[]} destinations
 * @returns {{ interests: string[], excludedInterests: string[], chips: string[], month: number, destination?: string, destinationSlug?: string,
 *   dateRange?: { startDate: string, endDate: string } | null, days?: number,
 *   travelers?: number, budget?: number, currency?: string, budgetLevel?: string, style?: string, pace?: string }}
 */
export function parseTravelRequest(text, destinations = []) {
  const n = normalize(text);
  const r = { ...readPreferences(text), chips: [], month: -1 };
  if (!n.trim()) return r;

  const dest = findDestination(n, destinations);
  const explicit = text.match(/^([^–\n]{1,80}?)\s*\([^)]*\)\s*–/)?.[1]?.trim();
  if (explicit || dest) {
    r.destination = explicit || dest.name;
    if (!explicit && dest.slug) r.destinationSlug = dest.slug;
    r.chips.push(`Úti cél: ${r.destination}`);
  }

  let m = n.match(new RegExp(`(?:^|[^a-z0-9])${NUM_RE}\\s*-?\\s*nap(os|ot|ra|ig)?\\b`));
  if (m) r.days = toNum(m[1]);
  if (!r.days && (m = n.match(new RegExp(`(?:^|[^a-z0-9])${NUM_RE}\\s*-?\\s*het(es|et|re)\\b`)))) r.days = toNum(m[1]) * 7;
  if (!r.days && /hosszu hetveg/.test(n)) r.days = 3;
  else if (!r.days && /hetveg/.test(n)) r.days = 2;
  const dateMatch = isoRangePattern.exec(n) ?? dateRangePattern.exec(n) ?? startDatePattern.exec(n);
  if (dateMatch) {
    r.dateRange = readDateRange(dateMatch.groups, r.days || undefined);
    if (r.dateRange) {
      const { startDate, endDate } = r.dateRange;
      const displayDate = (date) => date.replaceAll('-', '. ') + '.';
      r.chips.push(`Időszak: ${displayDate(startDate)} – ${displayDate(endDate)}`);
    }
  } else if (r.days) { r.days = clamp(r.days, 1, 14); r.chips.push(`${r.days} nap`); }

  if ((m = n.match(new RegExp(`(?:^|[^a-z0-9])${NUM_RE}\\s*(fo|fore|fos|szemely|ember)`)))) r.travelers = toNum(m[1]);
  else if (/\bketten\b|kettesben|parommal|parjammal|feleseg|ferjem|baratnommel|baratommal/.test(n)) r.travelers = 2;
  else if (/egyedul|szolo/.test(n)) r.travelers = 1;
  else if (/csalad/.test(n)) r.travelers = 4;
  if (r.travelers) { r.travelers = clamp(r.travelers, 1, 12); r.chips.push(`${r.travelers} fő`); }

  if ((m = n.match(/(\d[\d\s.]{1,9})\s*(eur|euro|€|ft|forint|huf)\b/))) {
    r.budget = Number(m[1].replace(/[\s.]/g, ''));
    r.currency = /ft|forint|huf/.test(m[2]) ? 'HUF' : 'EUR';
    r.chips.push(`Keret: ${formatTripMoney(r.budget, r.currency)}`);
  } else if (/olcso|takarekos|kis (koltseg|penz|keret)|kevesbol|keves penz|alacsony/.test(n)) { r.budgetLevel = 'low'; r.chips.push('Takarékos keret'); }
  else if (/luxus|kenyelmes|magas(abb)? (koltseg|keret)|bokezu|nagy keret/.test(n)) { r.budgetLevel = 'high'; r.chips.push('Bőkezű keret'); }
  else if (/kozepes|atlagos/.test(n)) { r.budgetLevel = 'mid'; r.chips.push('Közepes keret'); }

  if (/laza|nyugodt|lassu|pihenos/.test(n)) r.pace = 'relaxed';
  else if (/intenziv|sok program|porgos|aktiv/.test(n)) r.pace = 'intense';
  else if (/kiegyensulyozott/.test(n)) r.pace = 'balanced';
  if (r.pace) r.chips.push(`Tempó: ${PACES[r.pace].label.toLowerCase()}`);

  const monthIdx = MONTH_KEYS.findIndex((k) => n.includes(k));
  const season = /tavasz/.test(n) ? 3 : /nyar/.test(n) ? 6 : /\bosz/.test(n) ? 9 : /\b(tel|telen)\b/.test(n) ? 0 : -1;
  r.month = dateMatch ? -1 : monthIdx >= 0 ? monthIdx : season;
  if (r.month >= 0) r.chips.push(monthIdx >= 0 ? `Időszak: ${MONTHS[monthIdx]}` : `Időszak: ${['tél', '', '', 'tavasz', '', '', 'nyár', '', '', 'ősz'][season]}`);
  return r;
}

function suggestedStart(month) {
  const t = today();
  if (month === undefined || month < 0) return addDays(t, 30);
  let year = t.getFullYear();
  if (month < t.getMonth() || (month === t.getMonth() && t.getDate() > 12)) year++;
  return new Date(year, month, 12);
}

export const CURRENCIES = Object.keys(RATES_TO_HUF);

export function applyParsed(fields, parsed) {
  const next = { ...fields };
  if (parsed.destination) next.destination = parsed.destination;
  if (parsed.travelers) next.travelers = String(parsed.travelers);

  if (parsed.dateRange) {
    next.startDate = parsed.dateRange.startDate;
    next.endDate = parsed.dateRange.endDate;
  } else if (parsed.dateRange === undefined && (parsed.days || parsed.month >= 0)) {
    const duration = parsed.days || 4;
    const start = parsed.month >= 0 ? suggestedStart(parsed.month) : parseDate(fields.startDate) ?? suggestedStart();
    next.startDate = toISODate(start);
    next.endDate = toISODate(addDays(start, duration - 1));
  }
  if (parsed.budget !== undefined || parsed.budgetLevel) {
    if (parsed.currency) next.currency = parsed.currency;
    const start = parseDate(next.startDate), end = parseDate(next.endDate);
    const days = start && end ? Math.max(1, diffDays(start, end) + 1) : (parsed.days || 4);
    const perDay = { low: 100, mid: 200, high: 380 }[parsed.budgetLevel];
    next.budget = String(parsed.budget ?? roundBudget(convertMoney(perDay * days * (Number(next.travelers) || 2), 'EUR', next.currency), next.currency));
  }
  next.style = parsed.style ?? next.style;
  next.pace = parsed.pace ?? next.pace;
  if (parsed.interests.length) next.interests = parsed.interests;
  return next;
}
