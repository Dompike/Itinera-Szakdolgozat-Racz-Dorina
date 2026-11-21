import { useRef, useState } from 'react';
import { Doodle, Icon } from '../components/Graphics.tsx';
import { DEFAULT_PROMPT, DESTINATIONS, SAMPLE_PROMPTS } from '../landing/data/content.js';

const inspirations = (['rome', 'paris', 'lisbon'] as const).map((key) => ({
  key,
  ...DESTINATIONS[key],
  prompt: SAMPLE_PROMPTS.find((sample) => sample.key === key)?.prompt ?? DESTINATIONS[key].name,
}));

const STEPS = [
  { title: 'Írd le, mire vágysz', text: 'Add meg az úti célt, az időtartamot és az utazók számát.' },
  { title: 'Nézd meg az útitervet', text: 'Napi bontású programötleteket és egy becsült költségkeretet kapsz.' },
  { title: 'Hozd létre az utazásodat', text: 'A mentett utazáshoz bármikor hozzáadhatsz programokat és foglalásokat.' },
];

export function FirstRunOverview({ userName, prefill = '', onGenerate, onSkip }: {
  userName?: string;
  prefill?: string;
  onGenerate: (prompt: string) => void;
  onSkip?: () => void;
}) {
  const [prompt, setPrompt] = useState(prefill || DEFAULT_PROMPT);
  const [error, setError] = useState('');
  const textareaRef = useRef<HTMLTextAreaElement>(null);

  const start = (text: string) => {
    const value = text.trim();
    if (value.length < 8) {
      setError('Írj le legalább egy-két mondatot, vagy válassz egy mintát.');
      textareaRef.current?.focus();
      return;
    }
    setError('');
    onGenerate(value);
  };

  return (
    <section className="view ob-first">
      <header className="ob-first__head">
        <Doodle name="balloon" className="doodle ob-first__balloon" />
        <p className="eyebrow eyebrow--ai"><Icon name="sparkle" className="icon icon--sm" />{userName ? 'Üdv az Itinerában' : 'Mintaútiterv'}</p>
        <h1 className="display ob-first__title">
          {userName ? <>Szia, {userName}! Kezdjük az <span className="hl">első utazásoddal</span></> : <>Próbálj ki egy <span className="hl">mintaútitervet</span></>}
        </h1>
        <p className="lead">Kérj útitervet az AI-tól, vagy hozd létre az utazásodat kézzel. A mentett utazáshoz programokat, szállást és kiadásokat is hozzáadhatsz.</p>
      </header>

      <div className="ob-first__grid">
        <section className="card ob-ai" aria-labelledby="ob-ai-title">
          <span className="tape tape--center" aria-hidden="true" />
          {prefill && (
            <p className="notice notice--info ob-ai__prefill" role="status">
              <Icon name="info" />
              <span><strong>Betöltöttük a korábban megadott leírást.</strong>Indíthatod így, vagy átírhatod.</span>
            </p>
          )}
          <form onSubmit={(e) => { e.preventDefault(); start(prompt); }} noValidate>
            <div className="field">
              <label htmlFor="ob-prompt" id="ob-ai-title" className="label-strong">Írd le saját szavaiddal</label>
              <textarea
                id="ob-prompt" ref={textareaRef} className="ob-ai__textarea" rows={4} maxLength={600}
                value={prompt} aria-invalid={error ? 'true' : undefined} aria-describedby="ob-error"
                onChange={(e) => { setPrompt(e.target.value); if (error) setError(''); }}
              />
              <p className="field-error" id="ob-error" role="alert">{error}</p>
            </div>
            <div className="prompt-samples" role="group" aria-labelledby="ob-samples">
              <p className="prompt-samples__title" id="ob-samples"><Icon name="sparkle" className="icon icon--sm" />Nincs ötleted? Próbálj ki egy mintát</p>
              <div className="prompt-samples__chips">
                {SAMPLE_PROMPTS.map((s) => (
                  <button key={s.key} type="button" className={`chip chip--button ${prompt === s.prompt ? 'is-active' : ''}`.trim()} aria-pressed={prompt === s.prompt} onClick={() => setPrompt(s.prompt)}>{s.label}</button>
                ))}
              </div>
            </div>
            <button type="submit" className="btn btn--ai btn--lg btn--block"><Icon name="sparkle" />Útiterv generálása</button>
            <p className="form-note"><Icon name="info" className="icon icon--sm" />A leírást a Groq dolgozza fel. Személyes adatot ne írj bele.</p>
          </form>
        </section>

        <aside className="ob-side" aria-label="Hogyan működik">
          <h2 className="ob-side__title">Így megy majd</h2>
          <ol className="ob-steps">
            {STEPS.map((s, i) => (
              <li key={s.title}>
                <span className="ob-steps__num" aria-hidden="true">{i + 1}</span>
                <span><strong>{s.title}</strong><span>{s.text}</span></span>
              </li>
            ))}
          </ol>
        </aside>
      </div>

      <section className="ob-inspo" aria-labelledby="ob-inspo-title">
        <h2 className="ob-side__title" id="ob-inspo-title">Vagy válassz inspirációt</h2>
        <div className="ob-inspo__row">
          {inspirations.map((d) => (
            <button key={d.key} type="button" className="ob-inspo__item" onClick={() => start(d.prompt)}>
              <span className="ob-inspo__name">{d.name}</span>
              <span className="ob-inspo__tag">{d.tagline}</span>
              <span className="ob-inspo__go"><Icon name="sparkle" className="icon icon--sm" />Útiterv generálása</span>
            </button>
          ))}
        </div>
      </section>

      <footer className="ob-first__foot">
        <a href="#/trips/new" className="btn btn--primary"><Icon name="plus" />Inkább kézzel hozom létre</a>
        {onSkip && <button type="button" className="link-btn" onClick={onSkip}>Kihagyom, körülnézek</button>}
      </footer>
    </section>
  );
}
