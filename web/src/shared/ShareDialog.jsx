import React, { useEffect, useRef, useState } from 'react';
import { Icon } from '../landing/components/Primitives.jsx';

const EXPIRY = [
  { value: 'never', label: 'Nincs lejárat' },
  { value: '7', label: '7 nap' },
  { value: '30', label: '30 nap' },
];

const OPTIONS = [
  { key: 'notes', title: 'Saját megjegyzések', text: 'A programokhoz írt jegyzeteid.' },
  { key: 'stays', title: 'Szállás és közlekedés', text: 'Név, időpont és hozzávetőleges hely. Pontos cím nélkül.' },
  { key: 'budgetLimit', title: 'Költségkeret', text: 'Az utazásra beállított teljes keret.' },
  { key: 'budget', title: 'Költségek összegzése', text: 'Programárak és a kiadások kategóriánként, a keret nélkül.' },
];

/**
 * A tulajdonos megosztás-ablaka. Natív <dialog>.
 *  onClose()
 *  url           – a megosztási link (ha még nincs: onCreateLink() hozza létre)
 *  options       – { notes, stays, budget, budgetLimit } logikai értékek; onChange(next)
 *  expiry        – 'never' | '7' | '30'; onExpiryChange(value)
 *  onCreateLink / onRevoke
 */
export default function ShareDialog({ tripTitle, url, options, onChange, expiry = 'never', onExpiryChange, onCreateLink, onRevoke, onClose, pending, error, expiresAt }) {
  const ref = useRef(null);
  const [copied, setCopied] = useState(false);
  const [confirm, setConfirm] = useState(false);

  useEffect(() => {
    const d = ref.current;
    if (!d) return;
    d.showModal();
    return () => { if (d.open) d.close(); };
  }, []);

  const copy = async () => {
    try { await navigator.clipboard.writeText(url); }
    catch {
      document.getElementById('sh-link')?.select();
      if (!document.execCommand?.('copy')) return;
    }
    setCopied(true);
    setTimeout(() => setCopied(false), 2500);
  };

  return (
    <dialog ref={ref} className="sh-dialog" aria-labelledby="sh-dialog-title" onClose={() => { if (!ref.current?.open) onClose(); }}>
      <header className="sh-dialog__head">
        <div>
          <p className="eyebrow eyebrow--ai"><Icon name="share" className="icon icon--sm" />Megosztás</p>
          <h2 id="sh-dialog-title">{tripTitle}</h2>
        </div>
        <button type="button" className="icon-btn" aria-label="Bezárás" onClick={() => ref.current?.close()}><Icon name="x" /></button>
      </header>

      {error && <p className="sh-danger" role="alert">{error}</p>}
      {pending && <p role="status">Betöltés vagy mentés folyamatban…</p>}
      {!url && (
        <div className="sh-dialog__empty">
          <p>Hozz létre egy csak olvasható linket. Bárki megnyithatja, aki megkapja, fiók nélkül is, de szerkeszteni senki nem tudja.</p>
          <button type="button" className="btn btn--primary" onClick={onCreateLink} disabled={pending || !!error && !options}><Icon name="link" />Link létrehozása</button>
        </div>
      )}
      {options && (
        <>
          {url && <div className="field">
            <label htmlFor="sh-link" className="label-strong">Megosztási link</label>
            <div className="sh-dialog__link">
              <input id="sh-link" type="text" readOnly value={url} onFocus={(e) => e.target.select()} />
              <button type="button" className="btn btn--primary" onClick={copy}><Icon name={copied ? 'check' : 'copy'} />{copied ? 'Másolva!' : 'Másolás'}</button>
            </div>
            <p className="visually-hidden" role="status">{copied ? 'A link a vágólapra került.' : ''}</p>
          </div>}

          <fieldset disabled={pending} className="sh-dialog__opts">
            <legend className="label-strong">Mit lásson, aki megnyitja?</legend>
            <p className="sh-dialog__always"><Icon name="lock" className="icon icon--sm" />A foglalási számok és a feltöltött dokumentumok sosem kerülnek megosztásra.</p>
            {OPTIONS.map((o) => (
              <label className="sh-switch" key={o.key}>
                <input type="checkbox" checked={!!options[o.key]} onChange={(e) => onChange({ ...options, [o.key]: e.target.checked })} />
                <span className="sh-switch__track" aria-hidden="true" />
                <span className="sh-switch__text"><strong>{o.title}</strong><span>{o.text}</span></span>
              </label>
            ))}
          </fieldset>

          <div className="field">
            <label htmlFor="sh-expiry" className="label-strong">Lejárat</label>
            <select id="sh-expiry" disabled={pending} value={expiry} onChange={(e) => onExpiryChange?.(e.target.value)}>
              {EXPIRY.map((x) => <option key={x.value} value={x.value}>{x.label}</option>)}
            </select>
            {expiresAt && <p>Lejárat: {new Date(expiresAt).toLocaleString('hu-HU')}</p>}
          </div>

          <footer className="sh-dialog__foot">
            {url && (!confirm ? (
              <button type="button" className="link-btn sh-danger" onClick={() => setConfirm(true)}>Megosztás leállítása</button>
            ) : (
              <span className="sh-confirm" role="alert">
                A link azonnal érvényét veszti.
                <button type="button" className="btn btn--sm btn--ghost sh-danger" disabled={pending} onClick={() => { onRevoke?.(); setConfirm(false); }}>Leállítom</button>
                <button type="button" className="btn btn--sm btn--ghost" onClick={() => setConfirm(false)}>Mégse</button>
              </span>
            ))}
            <button type="button" className="btn btn--ghost" onClick={() => ref.current?.close()}>Kész</button>
          </footer>
        </>
      )}
    </dialog>
  );
}
