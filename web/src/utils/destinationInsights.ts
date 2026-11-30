import type { Destination } from '../api/destinations.ts';

export const monthNames = ['január', 'február', 'március', 'április', 'május', 'június', 'július', 'augusztus', 'szeptember', 'október', 'november', 'december'];
export const monthInitials = ['J', 'F', 'M', 'Á', 'M', 'J', 'J', 'A', 'S', 'O', 'N', 'D'];

/** Egységes írásmód a katalógus keresőmezőihez. */
export const normalizeText = (text: string) =>
  text.normalize('NFD').replace(/\p{M}/gu, '').toLocaleLowerCase('hu')
    .replace(/['’]/g, '').replace(/[^\p{L}\p{N}]+/gu, ' ').trim();

const monthPattern = new RegExp(monthNames.join('|'), 'g');

/**
 * A „május–június, szeptember” típusú szezonleírásból hónapindexeket (0–11) készít.
 * Null, ha a szövegből nem olvasható ki hónap, ilyenkor a cél nem szűrődik ki és nem kap szezonjelzést.
 */
export function seasonMonths(text: string | null): Set<number> | null {
  if (!text) return null;
  const lower = text.toLocaleLowerCase('hu');
  if (/egész év/.test(lower)) return new Set(Array.from({ length: 12 }, (_, index) => index));
  const months = new Set<number>();
  for (const part of lower.split(/[,;]| és /)) {
    const found = [...part.matchAll(monthPattern)].map((match) => monthNames.indexOf(match[0]));
    const first = found[0];
    const last = found[found.length - 1];
    if (first !== undefined && last !== undefined && found.length >= 2 && /[–—-]/.test(part)) {
      // Az év végén átnyúló tartomány is működik (pl. november–március).
      for (let month = first; ; month = (month + 1) % 12) {
        months.add(month);
        if (month === last) break;
      }
    } else {
      found.forEach((month) => months.add(month));
    }
  }
  return months.size > 0 ? months : null;
}

type DestinationRecommendation = {
  destination: Pick<Destination, 'name' | 'isFavorite'>;
  inSeasonNow: boolean;
};

export function compareRecommendedDestinations(a: DestinationRecommendation, b: DestinationRecommendation): number {
  return Number(b.destination.isFavorite) - Number(a.destination.isFavorite)
    || Number(b.inSeasonNow) - Number(a.inSeasonNow)
    || a.destination.name.localeCompare(b.destination.name, 'hu');
}

// Közelítő átváltás forintra. A korábbi kártyák is fix 395-ös euróárfolyamot használtak.
const hufPerUnit: Record<string, number> = { HUF: 1, EUR: 395, GBP: 465, USD: 360, CHF: 420 };

export function dailyCostHuf(destination: Destination): number | null {
  if (destination.avgDailyCost === null) return null;
  return Math.round(destination.avgDailyCost * (hufPerUnit[destination.costCurrency ?? 'EUR'] ?? 395));
}

export const formatHuf = (amount: number) => new Intl.NumberFormat('hu-HU').format(amount);

export type CostTier = 'budget' | 'mid' | 'premium';
export const costTierLabels: Record<CostTier, string> = { budget: 'Takarékos', mid: 'Közepes', premium: 'Prémium' };
export type CostTiers = { budgetMax: number; midMax: number };

/** A katalógus napi költségeit harmadai alapján becsüli a kerekített sávhatárokat. */
export function costTiers(destinations: Destination[]): CostTiers | null {
  const costs = destinations.map(dailyCostHuf).filter((cost): cost is number => cost !== null).sort((a, b) => a - b);
  if (costs.length < 6) return null;
  const round = (value: number) => Math.round(value / 1000) * 1000;
  const budgetMax = round(costs[Math.ceil(costs.length / 3) - 1] ?? 0);
  const midMax = round(costs[Math.ceil(costs.length * 2 / 3) - 1] ?? 0);
  return budgetMax < midMax ? { budgetMax, midMax } : null;
}

export function costTierOf(cost: number | null, tiers: CostTiers | null): CostTier | null {
  if (cost === null || !tiers) return null;
  return cost <= tiers.budgetMax ? 'budget' : cost <= tiers.midMax ? 'mid' : 'premium';
}
