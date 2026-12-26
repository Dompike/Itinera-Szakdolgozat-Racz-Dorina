import { destinationPhotoCreditsUrl } from '../utils/destinationImage.ts';
import { useMemo, useState } from 'react';
import { setDestinationFavorite, type Destination } from '../api/destinations.ts';
import { DestinationCard } from '../components/DestinationCard.tsx';
import { SelectField } from '../components/SelectField.tsx';
import { Doodle, Icon } from '../components/Graphics.tsx';
import { EmptyState } from '../components/Panels.tsx';
import {
  compareRecommendedDestinations, costTierLabels, costTierOf, costTiers, dailyCostHuf, formatHuf, monthNames, normalizeText, seasonMonths,
} from '../utils/destinationInsights.ts';

const PAGE_SIZE = 12;
type Sort = 'recommended' | 'name' | 'cost-asc' | 'cost-desc';
const sortOptions: { value: Sort; label: string }[] = [
  { value: 'recommended', label: 'Ajánlott' },
  { value: 'name', label: 'Név szerint' },
  { value: 'cost-asc', label: 'Olcsóbb elöl' },
  { value: 'cost-desc', label: 'Drágább elöl' },
];
const capitalize = (text: string) => text.charAt(0).toLocaleUpperCase('hu') + text.slice(1);

export function DestinationsPage({ destinations, loading, loadError, onDestinationFavoriteUpdated, onPlanDestination }: {
  destinations: Destination[];
  loading: boolean;
  onPlanDestination: (prompt: string, slug: string) => void;
  loadError: string | null;
  onDestinationFavoriteUpdated: (slug: string, favorite: boolean) => void;
}) {
  const [pendingSlugs, setPendingSlugs] = useState<string[]>([]);
  const [saveError, setSaveError] = useState('');
  const [view, setView] = useState<'all' | 'saved'>('all');
  const [query, setQuery] = useState('');
  const [country, setCountry] = useState('all');
  const [month, setMonth] = useState('any');
  const [budget, setBudget] = useState('any');
  const [sort, setSort] = useState<Sort>('recommended');
  const [limit, setLimit] = useState(PAGE_SIZE);
  const [currentMonth] = useState(() => new Date().getMonth());

  const tiers = useMemo(() => costTiers(destinations), [destinations]);
  const items = useMemo(() => destinations.map((destination) => {
    const months = seasonMonths(destination.bestSeason);
    const cost = dailyCostHuf(destination);
    return {
      destination, months, cost, tier: costTierOf(cost, tiers),
      inSeasonNow: months?.has(currentMonth) ?? false,
      search: normalizeText(`${destination.name} ${destination.country} ${destination.slug} ${destination.tagline ?? ''}`),
    };
  }), [destinations, tiers, currentMonth]);

  const savedCount = destinations.filter(({ isFavorite }) => isFavorite).length;
  const countries = useMemo(() => {
    const counts = new Map<string, number>();
    destinations.forEach(({ country: name }) => counts.set(name, (counts.get(name) ?? 0) + 1));
    return [...counts].sort(([a], [b]) => a.localeCompare(b, 'hu'));
  }, [destinations]);

  const hasFilters = query.trim() !== '' || country !== 'all' || month !== 'any' || budget !== 'any';
  const tokens = normalizeText(query).split(/\s+/).filter(Boolean);
  const filtered = items.filter(({ destination, months, tier, search }) =>
    (view === 'all' || destination.isFavorite)
    && (country === 'all' || destination.country === country)
    && (month === 'any' || months === null || months.has(Number(month)))
    && (budget === 'any' || tier === budget)
    && tokens.every((token) => search.includes(token)));
  const sorted = filtered.sort((a, b) => {
    if (sort === 'recommended') return compareRecommendedDestinations(a, b);
    const byName = a.destination.name.localeCompare(b.destination.name, 'hu');
    if (sort === 'name') return byName;
    if (a.cost === null || b.cost === null) return a.cost === b.cost ? byName : a.cost === null ? 1 : -1;
    return (sort === 'cost-asc' ? a.cost - b.cost : b.cost - a.cost) || byName;
  });
  const visible = sorted.slice(0, limit);

  function change<T>(set: (value: T) => void) {
    return (value: T) => { set(value); setLimit(PAGE_SIZE); };
  }
  function resetFilters() {
    setQuery(''); setCountry('all'); setMonth('any'); setBudget('any'); setLimit(PAGE_SIZE);
  }

  async function toggleFavorite(destination: Destination) {
    const { slug, name, isFavorite } = destination;
    setPendingSlugs((current) => [...current, slug]);
    setSaveError('');
    try {
      await setDestinationFavorite(slug, !isFavorite);
      onDestinationFavoriteUpdated(slug, !isFavorite);
    } catch {
      setSaveError(`Nem sikerült módosítani a kedvenceidet. Úti cél: ${name}. Próbáld újra.`);
    } finally {
      setPendingSlugs((current) => current.filter((pendingSlug) => pendingSlug !== slug));
    }
  }

  function startAiPlan({ name, country: place, slug }: Destination) {
    onPlanDestination(`${name} (${place}) – 4 napos útiterv két főre, látnivalókkal és helyi ételekkel.`, slug);
  }

  const budgetOptions = [{ value: 'any', label: 'Bármennyi' }, ...(tiers ? [
    { value: 'budget', label: `${costTierLabels.budget} (${formatHuf(tiers.budgetMax)} Ft-ig)` },
    { value: 'mid', label: `${costTierLabels.mid} (${formatHuf(tiers.budgetMax + 1)}–${formatHuf(tiers.midMax)} Ft)` },
    { value: 'premium', label: `${costTierLabels.premium} (${formatHuf(tiers.midMax)} Ft felett)` },
  ] : [])];

  return (
    <section className="view" data-view="destinations">
      <header className="view-head">
        <div>
          <h1 className="view-title">Úticélok</h1>
          <p className="view-sub">Mentsd el, ami megtetszik. Szűrj szezon és költség szerint, és indíts belőle utazást vagy AI-útitervet.</p>
        </div>
        <Doodle name="heart" className="doodle view-head__doodle" />
      </header>
      {saveError && <p role="alert" className="form-alert">{saveError}</p>}
      {loading ? (
        <EmptyState status="status" text="Az úti célok betöltése…" art={<span className="spinner" />} />
      ) : loadError ? (
        <EmptyState status="alert" title="Az úti célok nem érhetők el" text={loadError} />
      ) : destinations.length === 0 ? (
        <EmptyState art={<Doodle name="map" />} title="Jelenleg nincs böngészhető úti cél" />
      ) : (
        <>
          <section className="panel fav-toolbar" aria-label="Úti célok szűrése">
            <div className="fav-toolbar__top">
              <div className="field fav-search">
                <label className="visually-hidden" htmlFor="fav-search">Úti cél keresése</label>
                <div className="destination-field__control">
                  <Icon name="search" className="icon destination-field__search-icon" />
                  <input id="fav-search" type="search" value={query} placeholder="Város, ország vagy hangulat"
                    autoComplete="off" onChange={(event) => change(setQuery)(event.target.value)} />
                </div>
              </div>
              <div className="segmented" role="group" aria-label="Megjelenített úti célok">
                <button type="button" className={`segmented__btn${view === 'all' ? ' is-active' : ''}`} aria-pressed={view === 'all'}
                  onClick={() => change(setView)('all')}>Összes<span className="segmented__count">{destinations.length}</span></button>
                <button type="button" className={`segmented__btn${view === 'saved' ? ' is-active' : ''}`} aria-pressed={view === 'saved'}
                  onClick={() => change(setView)('saved')}><Icon name="heart" className="icon icon--sm" />Bakancslista<span className="segmented__count">{savedCount}</span></button>
              </div>
            </div>
            <div className="fav-toolbar__filters">
              <SelectField id="fav-country" label="Ország" value={country} onChange={change(setCountry)}
                options={[{ value: 'all', label: 'Minden ország' }, ...countries.map(([name, count]) => ({ value: name, label: `${name} (${count})` }))]} />
              <SelectField id="fav-month" label="Mikor utaznál?" value={month} onChange={change(setMonth)}
                options={[{ value: 'any', label: 'Bármikor' }, ...monthNames.map((name, index) => ({
                  value: String(index), label: `${capitalize(name)}${index === currentMonth ? ' (most)' : ''}`,
                }))]} />
              {tiers && <SelectField id="fav-budget" label="Napi költség fejenként" value={budget} onChange={change(setBudget)} options={budgetOptions} />}
              <SelectField id="fav-sort" label="Rendezés" value={sort} onChange={(value) => change(setSort)(value as Sort)} options={sortOptions} />
            </div>
            <div className="fav-toolbar__foot">
              <p className="fav-results" role="status" aria-live="polite"><strong>{sorted.length}</strong> úti cél{hasFilters ? ' a szűrők szerint' : ''}</p>
              {hasFilters && <button type="button" className="btn btn--ghost btn--sm" onClick={resetFilters}>Szűrők törlése</button>}
            </div>
          </section>
          {visible.length > 0 ? <>
            <div className="inspo-grid">
              {visible.map(({ destination, months, tier, inSeasonNow, cost }) => (
                <DestinationCard
                  key={destination.slug}
                  slug={destination.slug}
                  name={destination.name}
                  country={destination.country}
                  tagline={destination.tagline ?? ''}
                  season={destination.bestSeason ?? 'Egész évben'}
                  months={months} currentMonth={currentMonth} inSeasonNow={inSeasonNow}
                  price={cost !== null ? `~${formatHuf(cost)} Ft/fő/nap` : 'Költség hamarosan'}
                  tierLabel={tier ? costTierLabels[tier] : null}
                  image={destination.imageRef} imageAlt={destination.imageAlt}
                  favorite={destination.isFavorite}
                  favoritePending={pendingSlugs.includes(destination.slug)}
                  onFavorite={() => void toggleFavorite(destination)}
                  newTripHref={`#/trips/new?destination=${encodeURIComponent(destination.slug)}`}
                  onAiPlan={() => startAiPlan(destination)}
                />
              ))}
            </div>
            {sorted.length > visible.length && <div className="fav-more">
              <button type="button" className="btn btn--secondary" onClick={() => setLimit((current) => current + PAGE_SIZE)}>
                További úti célok ({sorted.length - visible.length})
              </button>
            </div>}
          </> : hasFilters ? (
            <EmptyState compact art={<Doodle name="compass" />} title="Nincs találat a megadott szűrőkre"
              text="Próbálj kevesebb szűrőt, vagy válassz másik hónapot."
              actions={<button type="button" className="btn btn--primary btn--sm" onClick={resetFilters}>Szűrők törlése</button>} />
          ) : (
            <EmptyState compact art={<Doodle name="heart" />} title="Még nincs kedvenc úti célod"
              text="Az összes úti cél között a szívre kattintva mentheted el, ami megtetszik."
              actions={<button type="button" className="btn btn--primary btn--sm" onClick={() => change(setView)('all')}>Úti célok böngészése</button>} />
          )}
        </>
      )}
      <footer><a className="link-arrow" href={destinationPhotoCreditsUrl}>A fotók forrásai</a></footer>
    </section>
  );
}
