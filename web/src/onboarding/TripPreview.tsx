import { Icon } from '../components/Graphics.tsx';
import { buildPreview, formatEuro } from '../landing/lib/demo.js';

export function TripPreview({ prompt, onEdit }: { prompt: string; onEdit: () => void }) {
  const preview = buildPreview(prompt);

  return (
    <section className="view ob-preview" aria-labelledby="ob-preview-title">
      <header className="view-head">
        <div>
          <p className="eyebrow">Mintaútiterv</p>
          <h1 className="view-title" id="ob-preview-title">
            {preview ? preview.dest.name : 'Ehhez az úti célhoz még nincs minta'}
          </h1>
          <p className="lead">{preview
            ? `${preview.days} nap · ${preview.travelers} fő · Becsült költség: ${formatEuro(preview.estimate)}`
            : 'Válassz a minták közül, vagy hozd létre az utazásodat kézzel.'}</p>
        </div>
      </header>
      {preview && <>
        <p>{preview.dest.intro} Az előnézet a meglévő mintából mutat programötleteket.</p>
        {preview.dest.plan.slice(0, preview.days).map((day, index) => (
          <section className="card ob-preview__day" key={day.title}>
            <h2 className="ob-side__title">{index + 1}. nap · {day.title}</h2>
            <ul>
              {day.items.map((item) => (
                <li key={`${item.t}-${item.title}`}>
                  <time>{item.t}</time>
                  <span><strong>{item.title}</strong><small>{item.place}</small></span>
                </li>
              ))}
            </ul>
          </section>
        ))}
      </>}
      <div className="button-row">
        <a className="btn btn--primary" href="#/trips/new"><Icon name="plus" />Utazás létrehozása</a>
        <button className="btn btn--ghost" type="button" onClick={onEdit}>Leírás szerkesztése</button>
      </div>
    </section>
  );
}
