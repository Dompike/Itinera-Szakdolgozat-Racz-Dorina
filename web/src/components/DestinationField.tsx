import { useId, useState } from 'react';
import type { Destination } from '../api/destinations.ts';
import { Icon } from './Graphics.tsx';

function searchKey(value: string) {
  return value.normalize('NFD').replace(/\p{M}/gu, '').toLocaleLowerCase('hu').trim().replace(/[\s-]+/g, ' ');
}

export function matchDestination(destinations: Destination[], name: string, slug?: string | null, country?: string | null) {
  if (slug) return destinations.find((item) => item.slug === slug && item.imageRef?.trim());
  const key = searchKey(name);
  const available = destinations.filter((item) => item.imageRef?.trim());
  const matches = available.filter((item) => searchKey(item.name) === key);
  if (!matches.length) return available.find((item) => searchKey(item.slug) === key);
  return matches.length === 1 ? matches[0] : matches.find((item) => searchKey(item.country) === searchKey(country ?? ''));
}

export const destinationSelectionError = 'Válassz egy fényképes úti célt a katalógusból.';

export function DestinationField({ id, destinations, value, selected, onQuery, onSelect, error, required }: {
  id: string;
  destinations: Destination[];
  value: string;
  selected?: Destination;
  onQuery: (text: string) => void;
  onSelect: (destination: Destination) => void;
  error?: string;
  required?: boolean;
}) {
  const listId = useId();
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(-1);
  const query = selected ? '' : searchKey(value);
  const matches = destinations.filter(({ imageRef, name, country, slug }) =>
    imageRef?.trim() && (searchKey(`${name} ${country}`).includes(query) || searchKey(slug).includes(query)),
  ).sort((a, b) => a.name.localeCompare(b.name, 'hu'));

  function select(destination: Destination) {
    onSelect(destination);
    setOpen(false);
    setActive(-1);
  }

  return <div className="field destination-field" onBlur={(event) => {
    if (!event.currentTarget.contains(event.relatedTarget)) { setOpen(false); setActive(-1); }
  }}>
    <label htmlFor={id}>Úti cél{required && <> <span className="req" aria-hidden="true">*</span></>}</label>
    <div className="destination-field__control">
      <Icon name="search" className="icon destination-field__search-icon" />
      <input id={id} name="destination" role="combobox" type="text" value={value}
        aria-expanded={open} aria-autocomplete="list" aria-controls={open ? listId : undefined}
        aria-activedescendant={open && matches[active] ? `${listId}-${matches[active].slug}` : undefined}
        aria-invalid={Boolean(error)} aria-describedby={error ? `${id}-error` : undefined}
        maxLength={80} placeholder="Keresés úti cél vagy ország szerint" autoComplete="off" required={required}
        onFocus={() => setOpen(true)} onClick={() => setOpen(true)}
        onChange={(event) => { onQuery(event.currentTarget.value); setOpen(true); setActive(-1); }}
        onKeyDown={(event) => {
          if (event.key === 'Escape') { setOpen(false); setActive(-1); return; }
          if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
            event.preventDefault();
            setOpen(true);
            if (matches.length) setActive((index) => event.key === 'ArrowDown'
              ? Math.min(index + 1, matches.length - 1)
              : index < 0 ? matches.length - 1 : Math.max(index - 1, 0));
          }
          const choice = matches[active];
          if (event.key === 'Enter' && open && choice) { event.preventDefault(); select(choice); }
        }} />
    </div>
    {open && <div className="destination-popover">
      <div id={listId} role="listbox" aria-label="Katalógusbeli úti célok">
        {matches.map((destination, index) => (
          <button id={`${listId}-${destination.slug}`} type="button" role="option" tabIndex={-1}
            aria-selected={active === index || (active < 0 && selected?.slug === destination.slug)} key={destination.slug}
            ref={active === index ? (node) => { node?.scrollIntoView({ block: 'nearest' }); } : undefined}
            onMouseDown={(event) => event.preventDefault()} onClick={() => select(destination)}>
            <span className="destination-popover__name"><Icon name="pin" className="icon icon--sm" />{destination.name}</span>
            <span className="destination-popover__country">{destination.country}</span>
          </button>
        ))}
      </div>
      {matches.length === 0 && <p className="destination-popover__empty" role="status">Nincs ilyen úti cél a katalógusban.</p>}
    </div>}
    {error && <p className="field-error" id={`${id}-error`}>{error}</p>}
  </div>;
}
