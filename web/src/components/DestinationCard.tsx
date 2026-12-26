import { useState } from 'react';
import { destinationImageUrl, fallbackDestinationImage } from '../utils/destinationImage.ts';
import { monthInitials, monthNames } from '../utils/destinationInsights.ts';
import { Icon, InkStamp } from './Graphics.tsx';

export function DestinationCard({ slug, name, country, tagline, season, months, currentMonth, inSeasonNow, price, tierLabel, image, imageAlt, favorite, favoritePending, onFavorite, newTripHref, onAiPlan }: {
  slug: string;
  name: string;
  country: string;
  tagline: string;
  season: string;
  months: Set<number> | null;
  currentMonth: number;
  inSeasonNow: boolean;
  price: string;
  tierLabel: string | null;
  image: string | null;
  imageAlt?: string | null;
  favorite: boolean;
  favoritePending: boolean;
  onFavorite: () => void;
  newTripHref: string;
  onAiPlan: () => void;
}) {
  const [failedImage, setFailedImage] = useState<string>();
  const photo = destinationImageUrl(image, 700);
  const showPhoto = photo && photo !== failedImage;

  return (
    <article className="inspo-card dest-card">
      <div className="postage inspo-card__stamp">
        <div className="media inspo-card__media">
          <img src={showPhoto ? photo : destinationImageUrl(fallbackDestinationImage, 700)}
            alt={showPhoto ? imageAlt ?? `${name} látképe` : ''} loading="lazy"
            onError={showPhoto ? () => setFailedImage(photo) : undefined} />
        </div>
        <span className="inspo-card__value">{price}</span>
        {inSeasonNow && <span className="chip chip--photo dest-card__badge"><Icon name="sun" className="icon" />Most ideális</span>}
        <button type="button" data-destination-slug={slug} disabled={favoritePending} onClick={onFavorite}
          className={`icon-btn icon-btn--photo icon-btn--sm inspo-card__fav${favorite ? ' is-on' : ''}`}
          aria-label={`${name} kedvenc státuszának váltása`} aria-pressed={favorite}><Icon name="heart" /></button>
      </div>
      <div className="inspo-card__body">
        <div className="inspo-card__head">
          <div><h3 className="inspo-card__title">{name}</h3><p className="inspo-card__country">{country}</p></div>
          {favorite && <InkStamp top="Kedvenc" main="♥" className="inspo-card__postmark" />}
        </div>
        <p className="inspo-card__tagline">{tagline}</p>
        {months && <div className="season-strip" role="img" aria-label={`Ideális hónapok: ${season}`}>
          {monthInitials.map((initial, month) => <span key={monthNames[month]}
            className={`season-strip__m${months.has(month) ? ' is-good' : ''}${month === currentMonth ? ' is-now' : ''}`}>{initial}</span>)}
        </div>}
        <div className="inspo-card__meta">
          <span className="chip chip--outline"><Icon name="calendar" className="icon" />{season}</span>
          {tierLabel && <span className="chip chip--outline"><Icon name="wallet" className="icon" />{tierLabel}</span>}
        </div>
        <div className="inspo-card__actions">
          <button type="button" className="btn btn--ai btn--sm" aria-label={`Útiterv készítése AI-val: ${name}`} onClick={onAiPlan}><Icon name="sparkle" className="icon icon--sm" />Útiterv AI-val</button>
          <a className="btn btn--ghost btn--sm" aria-label={`Új utazás indítása: ${name}`} href={newTripHref}>Új utazás</a>
        </div>
      </div>
    </article>
  );
}
