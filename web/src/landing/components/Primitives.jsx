import React, { useState } from 'react';
import spriteHtml from '../data/sprite.svg.html?raw';

/** Az ikonok és firkák SVG-sprite-ja (a mockup készletéből). Egyszer kell az oldalra tenni. */
export function Sprite() {
  // Saját, statikus, megbízható markup: a mockup ikonkészlete.
  return <div dangerouslySetInnerHTML={{ __html: spriteHtml }} />;
}

export function Icon({ name, className = 'icon' }) {
  return (
    <svg className={className} aria-hidden="true" focusable="false">
      <use href={`#i-${name}`} />
    </svg>
  );
}

/** Kézzel rajzolt díszítőelem: sosem hordoz információt, ezért rejtett a képernyőolvasók elől. */
export function Doodle({ name, className = '' }) {
  return (
    <svg className={`doodle ${className}`.trim()} aria-hidden="true" focusable="false">
      <use href={`#d-${name}`} />
    </svg>
  );
}

export function Brand({ className = '' }) {
  return (
    <span className={`brand ${className}`.trim()}>
      <svg className="brand__mark" viewBox="0 0 32 32" aria-hidden="true">
        <rect width="32" height="32" rx="9" className="brand__mark-bg" />
        <path d="M9.5 22.5c0-4.2 13-2.8 13-8.2 0-3.6-4.6-4.6-6.5-4.8" className="brand__mark-route" />
        <circle cx="9.5" cy="22.5" r="2.4" className="brand__mark-dot" />
        <path d="M19 6.5a3 3 0 0 1 3 3c0 2.2-3 4.8-3 4.8s-3-2.6-3-4.8a3 3 0 0 1 3-3z" className="brand__mark-pin" />
      </svg>
      <span className="brand__name">Itinera</span>
    </span>
  );
}

export function Postmark({ top, main, bottom, className = '' }) {
  return (
    <span className={`postmark ${className}`.trim()} aria-hidden="true">
      <span className="postmark__ring">
        <span className="postmark__top">{top}</span>
        <strong className="postmark__main">{main}</strong>
        {bottom ? <span className="postmark__bottom">{bottom}</span> : null}
      </span>
    </span>
  );
}

export function imgUrl(id, w = 800) {
  return `https://images.unsplash.com/photo-${id}?w=${w}&q=72&auto=format&fit=crop`;
}

/** Fotó tartalék nézettel: ha a kép nem tölt be, a design system „kézírásos” címkéje jelenik meg. */
export function Media({ imgId, src, label, alt = '', className = '', w = 800, eager = false }) {
  const [failed, setFailed] = useState(false);
  const imageUrl = src ?? (imgId ? imgUrl(imgId, w) : undefined);
  const fallback = !imageUrl || failed;
  return (
    <div className={`media ${className} ${fallback ? 'media--fallback' : ''}`.trim()} data-label={label}>
      {!fallback && (
        <img
          src={imageUrl}
          alt={alt}
          loading={eager ? 'eager' : 'lazy'}
          decoding="async"
          onError={() => setFailed(true)}
        />
      )}
    </div>
  );
}

export function SectionHead({ eyebrow, eyebrowAi = false, title, sub, id, children }) {
  return (
    <header className="section-head section-head--stack">
      <div>
        {eyebrow && (
          <p className={`eyebrow ${eyebrowAi ? 'eyebrow--ai' : ''}`.trim()}>
            {eyebrowAi && <Icon name="sparkle" className="icon icon--sm" />}
            {eyebrow}
          </p>
        )}
        <h2 className="section-title section-title--xl" id={id}>{title}</h2>
        {sub && <p className="section-sub section-sub--lg">{sub}</p>}
      </div>
      {children}
    </header>
  );
}
