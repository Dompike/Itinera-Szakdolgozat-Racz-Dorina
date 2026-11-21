import { FilePicker } from '../components/FilePicker.tsx';
import { useEffect, useRef, useState } from 'react';
import { Icon } from '../components/Graphics.tsx';
import { DOC_TYPES } from './types.js';

import { documentAccept } from '../api/documents.ts';

const EMPTY = { type: 'transport', title: '', ref: '', date: '', time: '', note: '' };

/** Új / szerkesztett dokumentum: lefelé csúszó panel mobilon. initial: szerkesztendő elem vagy null. */
export default function DocumentSheet({ initial, onSave, onClose, pending, saveError }) {
  const ref = useRef(null);
  const titleRef = useRef(null);
  const [form, setForm] = useState(() => initial ? Object.fromEntries(Object.keys(EMPTY).map((key) => [key, initial[key] ?? ''])) : EMPTY);
  const [file, setFile] = useState(null);
  const [error, setError] = useState('');

  useEffect(() => {
    const dialog = ref.current;
    dialog.showModal();
    return () => dialog.close();
  }, []);

  const set = (k) => (e) => setForm((f) => ({ ...f, [k]: e.target.value }));
  const submit = (e) => {
    e.preventDefault();
    if (!form.title.trim()) { setError('Adj nevet a dokumentumnak.'); titleRef.current?.focus(); return; }
    onSave?.({ ...form, title: form.title.trim(), ref: form.ref.trim(), note: form.note.trim(), file });
  };

  return (
    <dialog ref={ref} className="dc-sheet td-sheet" aria-labelledby="dc-sheet-title" onCancel={(event) => { event.preventDefault(); if (!pending) onClose(); }}>
      <form onSubmit={submit} noValidate>
        <header className="td-sheet__head">
          <h2 id="dc-sheet-title">{initial ? 'Dokumentum szerkesztése' : 'Új dokumentum'}</h2>
          <button type="button" className="icon-btn" onClick={onClose} disabled={pending} aria-label="Bezárás"><Icon name="x" /></button>
        </header>
        {saveError && <p className="form-alert" role="alert">{saveError}</p>}
        <div className="field">
          <label className="label-strong" htmlFor="dc-title">Név</label>
          <input id="dc-title" type="text" autoFocus maxLength={160} ref={titleRef} value={form.title} onChange={set('title')} placeholder="pl. Repülőjegy Rómába" aria-invalid={!!error} aria-describedby={error ? 'dc-err' : undefined} />
          {error && <p id="dc-err" className="field-error" role="alert">{error}</p>}
        </div>
        <fieldset className="td-cats">
          <legend className="label-strong">Típus</legend>
          <div className="td-cats__row">
            {DOC_TYPES.map((t) => (
              <label key={t.id} className="td-cat">
                <input type="radio" name="dc-type" checked={form.type === t.id} onChange={() => setForm((f) => ({ ...f, type: t.id }))} />
                <span><Icon name={t.icon} />{t.label}</span>
              </label>
            ))}
          </div>
        </fieldset>
        <div className="field">
          <label className="label-strong" htmlFor="dc-ref">Foglalási szám</label>
          <input id="dc-ref" type="text" maxLength={120} value={form.ref} onChange={set('ref')} autoCapitalize="characters" autoComplete="off" />
        </div>
        <div className="dc-row">
          <div className="field"><label className="label-strong" htmlFor="dc-date">Dátum</label><input id="dc-date" type="date" value={form.date} onChange={set('date')} /></div>
          <div className="field"><label className="label-strong" htmlFor="dc-time">Időpont</label><input id="dc-time" type="time" value={form.time} onChange={set('time')} /></div>
        </div>
        <div className="field">
          <label className="label-strong" htmlFor="dc-note">Megjegyzés</label>
          <input id="dc-note" type="text" maxLength={1200} value={form.note} onChange={set('note')} />
        </div>
        <div className="field">
          <label className="label-strong" htmlFor="dc-file">Fájl (PDF vagy kép)</label>
          <FilePicker id="dc-file" accept={documentAccept} helpId="dc-file-help" disabled={pending} onFileChange={setFile} />
          <p id="dc-file-help" className="field-help">PDF, JPEG, PNG, GIF vagy WebP, legfeljebb 5 MB.</p>
          {initial?.fileName && !file && <p className="field-hint">Jelenleg: {initial.fileName}</p>}
        </div>
        <button type="submit" className="btn btn--primary btn--lg btn--block" disabled={pending}>{pending ? 'Mentés…' : 'Mentés'}</button>
      </form>
    </dialog>
  );
}
