import { destinationImageUrl, fallbackDestinationImage } from '../utils/destinationImage.ts';
import type { ReactNode } from 'react';
import { Icon, Doodle, InkStamp } from './Graphics.tsx';

export function EmptyState({ title, text, art, actions, compact = false, status, heading: Heading = 'h2' }: {
  title?: string;
  text?: string;
  art?: ReactNode;
  actions?: ReactNode;
  compact?: boolean;
  status?: 'alert' | 'status';
  heading?: 'h2' | 'h3';
}) {
  return <div className={`empty${compact ? ' empty--compact' : ''}`}>
    {art && <div className="empty__visual" aria-hidden="true">{art}</div>}
    <div className="empty__copy" role={status}>
      {title && <Heading className="empty__title">{title}</Heading>}
      {text && <p className="empty__text">{text}</p>}
    </div>
    {actions && <div className="empty__actions">{actions}</div>}
  </div>;
}

export function EmptyPanel({ text }: { text: string }) {
  return <EmptyState compact art={<Doodle name="suitcase" />} text={text} />;
}

export function InspoCard({ slug, name, country, season, tagline, price, image, imageAlt, favorite, favoritePending, onFavorite }: { slug: string; name: string; country: string; season: string; tagline: string; price: string; image: string | null; imageAlt?: string | null; favorite?: boolean; favoritePending?: boolean; onFavorite: () => void }) {
  return (
    <article className="inspo-card">
      <div className="postage inspo-card__stamp">
        <div className="media inspo-card__media"><img src={destinationImageUrl(image ?? fallbackDestinationImage, 700)} alt={image ? imageAlt ?? `${name} látképe` : ''} loading="lazy" /></div>
        <span className="inspo-card__value">{price}</span>
        <button type="button" data-destination-slug={slug} disabled={favoritePending} onClick={onFavorite} className={`icon-btn icon-btn--photo icon-btn--sm inspo-card__fav${favorite ? ' is-on' : ''}`} aria-label={`${name} kedvenc státuszának váltása`} aria-pressed={favorite}><Icon name="heart" /></button>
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
