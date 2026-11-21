import { useEffect, useMemo, useState } from 'react';
import { Icon } from '../components/Graphics.tsx';
import DocumentSheet from './DocumentSheet.jsx';
import { copyText, fmtDocDate, groupDocs } from './utils.js';

export default function DocumentsView({ trip, documents, onSave, onDelete, onOpenFile, logisticsHref }) {
  const [editing, setEditing] = useState(null);
  const [open, setOpen] = useState(false);
  const [copied, setCopied] = useState('');
  const [error, setError] = useState('');
  const [pending, setPending] = useState(false);
  const [confirmId, setConfirmId] = useState(null);
  const groups = useMemo(() => groupDocs(documents), [documents]);

  useEffect(() => {
    if (!copied) return undefined;
    const t = setTimeout(() => setCopied(''), 2500);
    return () => clearTimeout(t);
  }, [copied]);

  const copy = async (d) => setCopied((await copyText(d.ref)) ? `Másolva: ${d.ref}` : 'A másolás nem sikerült, jelöld ki kézzel.');
  const run = async (action) => {
    setPending(true);
    setError('');
    try {
      await action();
    } catch (cause) {
      setError(cause.message || 'A művelet nem sikerült.');
    } finally {
      setPending(false);
    }
  };
  const openNew = () => { setError(''); setEditing(null); setOpen(true); };
  const openEdit = (d) => { setError(''); setEditing(d); setOpen(true); };

  return (
    <div className="dc-page">
      <header className="dc-head">
        <div>
          <p className="td-head__trip">{trip?.title}</p>
          <h2 className="dc-title">Foglalások és dokumentumok</h2>
        </div>
        <button type="button" className="btn btn--primary" disabled={pending} onClick={openNew}><Icon name="plus" /> Új</button>
      </header>
      <p className="notice dc-private"><Icon name="lock" /><span>Csak te látod. A foglalási számok és a fájlok soha nem jelennek meg a megosztott útiterven.</span></p>

      {!open && error && <p className="form-alert" role="alert">{error}</p>}
      {groups.length === 0 && (
        <div className="card dc-empty">
          <Icon name="ticket" />
          <h3>Még nincs dokumentum</h3>
          <p>Add hozzá a jegyeidet és a szállásfoglalásodat, hogy utazás közben egy helyen legyenek.</p>
          <button type="button" className="btn btn--primary" disabled={pending} onClick={openNew}>Első dokumentum hozzáadása</button>
        </div>
      )}

      {groups.map((g) => (
        <section key={g.id} aria-labelledby={`dc-g-${g.id}`}>
          <h3 id={`dc-g-${g.id}`} className="td-section-title"><Icon name={g.icon} />{g.label}</h3>
          <ul className="dc-list">
            {g.docs.map((d) => (
              <li key={d.id} className="card dc-card">
                <div className="dc-card__top">
                  <div>
                    <strong>{d.title}</strong>
                    {(d.date || d.time) && <p className="dc-meta">{fmtDocDate(d.date, d.time)}</p>}
                  </div>
                  {d.fileName && <span className="chip dc-offline">Csak online</span>}
                </div>
                {d.ref && (
                  <button type="button" className="dc-ref" onClick={() => copy(d)} aria-label={`Foglalási szám másolása: ${d.ref}`}>
                    <span>{d.ref}</span><Icon name="copy" />
                  </button>
                )}
                {d.fileName && <p className="dc-meta">{d.fileName}</p>}
                {d.note && <p className="dc-note">{d.note}</p>}
                <div className="dc-actions">
                  {d.fileName
                    ? <button type="button" className="btn btn--ghost" disabled={pending} onClick={() => run(() => onOpenFile(d))}><Icon name="download" /> Letöltés</button>
                    : <span className="dc-nofile">Nincs csatolt fájl</span>}
                  {d.booking
                    ? <a className="btn btn--ghost" href={logisticsHref}>Foglalás részletei</a>
                    : <button type="button" className="icon-btn" disabled={pending} onClick={() => openEdit(d)} aria-label={`${d.title} szerkesztése`}><Icon name="edit" /></button>}
                  {(!d.booking || d.fileName) && (confirmId === d.id
                    ? <button type="button" className="btn btn--ghost dc-danger" disabled={pending} onClick={() => run(async () => { await onDelete(d.id); setConfirmId(null); })} onBlur={() => setConfirmId(null)} autoFocus>{d.booking ? 'Törlöd a csatolt fájlt?' : 'Biztosan törlöd?'}</button>
                    : <button type="button" className="icon-btn" disabled={pending} onClick={() => setConfirmId(d.id)} aria-label={`${d.title} ${d.booking ? 'csatolmányának törlése' : 'törlése'}`}><Icon name="trash" /></button>)}
                </div>
              </li>
            ))}
          </ul>
        </section>
      ))}

      <p className="visually-hidden" role="status">{copied}</p>
      {copied && <div className="toast-region" aria-hidden="true"><p className="toast">{copied}</p></div>}
      {open && <DocumentSheet initial={editing} pending={pending} saveError={error}
        onClose={() => { setError(''); setOpen(false); }}
        onSave={(doc) => run(async () => { await onSave(doc, editing?.id); setOpen(false); })} />}
    </div>
  );
}
