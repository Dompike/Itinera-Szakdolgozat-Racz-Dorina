import { DESTINATIONS } from '../data/content.js';

/** Ékezetek nélküli, kisbetűs alak a szövegértelmezéshez. */
export function normalize(str) {
  return String(str || '').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '');
}

const NUMBER_WORDS = { egy: 1, ket: 2, harom: 3, negy: 4, ot: 5, hat: 6, het: 7, nyolc: 8 };
const toNumber = (s) => (/^\d+$/.test(s) ? Number(s) : NUMBER_WORDS[s] ?? null);

export function findDestination(text) {
  const n = normalize(text);
  if (!n.trim()) return null;
  for (const [key, dest] of Object.entries(DESTINATIONS)) {
    if (dest.match.test(n)) return { key, ...dest };
  }
  return null;
}

/** A leírásból kiolvassa az úti célt, a napok és az utazók számát. */
export function parsePrompt(text) {
  const n = normalize(text);
  const dest = findDestination(text);

  let days = null;
  const d1 = /(\d+|egy|ket|harom|negy|ot|hat|het|nyolc)\s*-?\s*napos/.exec(n);
  const d2 = /(\d+)\s*nap\b/.exec(n);
  if (d1) days = toNumber(d1[1]);
  else if (d2) days = Number(d2[1]);

  let travelers = null;
  const t1 = /\b(\d+|ket|harom|negy|ot|hat)\s*fo(?:re|vel|t)?\b/.exec(n);
  if (t1) travelers = toNumber(t1[1]);
  else if (/egyedul/.test(n)) travelers = 1;
  else if (/kettesben|ketten/.test(n)) travelers = 2;

  const clamp = (v, min, max) => (v === null ? null : Math.min(max, Math.max(min, v)));
  return { dest, days: clamp(days, 2, 14), travelers: clamp(travelers, 1, 12) };
}

export function formatEuro(amount) {
  // 1 400 € (a hu-HU Intl az EUR-t „EUR” kóddal írná, és 4 jegyű számnál nem csoportosít)
  const grouped = String(Math.round(amount)).replace(/\B(?=(\d{3})+(?!\d))/g, ' ');
  return `${grouped} €`;
}

/** Szimulált „generálás”: a megadott adatokból és az előre elkészített mintából állítja össze az előnézetet. */
export function buildPreview(text) {
  const parsed = parsePrompt(text);
  if (!parsed.dest) return null;
  const { dest } = parsed;
  const days = parsed.days ?? dest.days;
  const travelers = parsed.travelers ?? 2;
  const estimate = Math.round((dest.daily * days * travelers) / 50) * 50;
  return {
    key: dest.key,
    dest,
    days,
    travelers,
    estimate,
    daysAssumed: parsed.days === null,
    travelersAssumed: parsed.travelers === null,
  };
}
