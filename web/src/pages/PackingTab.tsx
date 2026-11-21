import { useRef, useState, type FormEvent } from 'react';
import { ApiError } from '../api/client.ts';
import { addPackingItem, deletePackingItem, restorePackingItem, suggestPackingItems, updatePackingItem } from '../api/packing.ts';
import type { Trip, TripDetailPacking } from '../api/trips.ts';
import { DownwardSelectField } from '../components/DownwardSelectField.tsx';
import { Doodle, Icon } from '../components/Graphics.tsx';
import { Toast, ToastRegion, type Notice } from '../components/Toast.tsx';

const groups = [
  ['docs', 'Dokumentumok'],
  ['clothes', 'Ruházat'],
  ['toiletries', 'Tisztálkodás, egészség'],
  ['tech', 'Elektronika'],
  ['other', 'Egyéb'],
] as const;
const groupOptions = groups.map(([value, label]) => ({ value, label }));

type PendingAction = 'add' | 'toggle' | 'delete' | 'restore' | 'suggest-head' | 'suggest-empty';

export function PackingTab({ trip, packing, onPackingUpdated }: {
  trip: Trip;
  packing: TripDetailPacking[];
  onPackingUpdated: (value: TripDetailPacking[]) => void;
}) {
  const canEdit = trip.role === 'owner' || trip.role === 'editor';
  const [pending, setPending] = useState<PendingAction | null>(null);
  const saving = useRef(false);
  const [invalidLabel, setInvalidLabel] = useState(false);
  const [group, setGroup] = useState('other');
  const [notices, setNotices] = useState<(Notice & { id: number })[]>([]);
  const noticeId = useRef(0);
  const labelInput = useRef<HTMLInputElement>(null);
  const total = packing.length;
  const done = packing.filter((item) => item.isPacked).length;

  function notify(notice: Notice) {
    const id = ++noticeId.current;
    setNotices((previous) => [...previous.slice(-2), { ...notice, id }]);
  }

  async function mutate<T extends { packing: TripDetailPacking[] }>(
    action: PendingAction, save: () => Promise<T>, onSuccess?: (result: T) => void,
  ) {
    if (!canEdit || saving.current) return;
    saving.current = true;
    setPending(action);
    try {
      const result = await save();
      onPackingUpdated(result.packing);
      onSuccess?.(result);
    } catch (cause) {
      notify({
        type: cause instanceof ApiError && cause.status === 409 ? 'info' : 'error',
        message: cause instanceof ApiError ? cause.message : 'A csomaglista módosítása nem sikerült.',
      });
    } finally {
      saving.current = false;
      setPending(null);
    }
  }

  function addItem(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (saving.current) return;
    const form = event.currentTarget;
    const values = new FormData(form);
    const label = String(values.get('label') ?? '').trim();
    if (!label) {
      setInvalidLabel(true);
      labelInput.current?.focus();
      notify({ type: 'error', message: 'Írd be a tétel nevét.' });
      return;
    }
    void mutate('add', () => addPackingItem(trip.id, label, String(values.get('group') ?? 'other')), () => {
      form.reset();
      setGroup('other');
      labelInput.current?.focus();
    });
  }

  function deleteItem(item: TripDetailPacking) {
    void mutate('delete', () => deletePackingItem(trip.id, item.id), ({ undoToken }) => {
      notify({
        type: 'success',
        message: `Törölve: ${item.label}`,
        action: { label: 'Visszavonás', onClick: () => { void mutate('restore', () => restorePackingItem(trip.id, undoToken)); } },
      });
    });
  }

  function suggestionButton(action: 'suggest-head' | 'suggest-empty') {
    return <button type="button" className={`btn btn--ai btn--sm${pending === action ? ' is-loading' : ''}`}
      disabled={pending !== null} aria-busy={pending === action} onClick={() => {
        void mutate(action, () => suggestPackingItems(trip.id), ({ added }) => notify({
          type: 'ai',
          message: added ? `${added} javasolt tétel került a listára (szimulált AI-javaslat).` : 'A lista már tartalmazza a javasolt tételeket.',
        }));
      }}><Icon name="sparkle" className="icon icon--sm" />Javaslatok AI-val</button>;
  }

  return <div className="stack">
    <section className="card">
      <div className="packing-head">
        <div className="packing-progress">
          <div className="packing-progress__label"><span>Bepakolva</span><strong>{done} / {total}</strong></div>
          <div className="bar bar--sage bar--lg" role="progressbar" aria-label="Bepakolva" aria-valuenow={done}
            aria-valuemax={total || 1} aria-valuetext={`${done} / ${total}`}>
            <span className="bar__fill" style={{ width: `${total ? (done / total) * 100 : 0}%` }} />
          </div>
        </div>
        {canEdit && suggestionButton('suggest-head')}
      </div>
      {canEdit && <form className="packing-add" onSubmit={addItem} noValidate>
        <label className="visually-hidden" htmlFor="pk-label">Új tétel</label>
        <input id="pk-label" name="label" type="text" maxLength={60} placeholder="Új tétel, pl. napszemüveg" autoComplete="off"
          ref={labelInput} readOnly={pending === 'add'} aria-invalid={invalidLabel || undefined} onChange={() => setInvalidLabel(false)} />
        <DownwardSelectField id="pk-group" label="Csoport" hideLabel name="group" value={group} options={groupOptions}
          onChange={setGroup} disabled={pending === 'add'} />
        <button type="submit" className="btn btn--primary" disabled={pending !== null}><Icon name="plus" className="icon icon--sm" />Hozzáadás</button>
      </form>}
    </section>

    {total === 0 ? <section className="empty packing-empty">
      <Doodle name="suitcase" className="doodle empty__art" />
      <h2 className="empty__title">Még üres a csomaglista</h2>
      {canEdit && <>
        <p className="empty__text">Adj hozzá tételeket, vagy kérj javaslatot az úti cél, az évszak és az utazás típusa alapján.</p>
        {suggestionButton('suggest-empty')}
      </>}
    </section> : <div className="packing-groups">
      {groups.map(([code, title]) => {
        const items = packing.filter((item) => code === 'other'
          ? !groups.some(([knownCode]) => knownCode !== 'other' && knownCode === item.groupCode)
          : item.groupCode === code);
        if (!items.length) return null;
        return <section className="panel" key={code}>
          <h3 className="packing-group__title">{title}<span>{items.filter((item) => item.isPacked).length}/{items.length}</span></h3>
          <ul className="packing-list">
            {items.map((item) => <li className={`packing-item${item.isPacked ? ' is-done' : ''}`} key={item.id}>
              <label className="check">
                <input type="checkbox" checked={item.isPacked} disabled={!canEdit} aria-disabled={pending !== null || undefined}
                  onChange={(event) => { void mutate('toggle', () => updatePackingItem(trip.id, item.id, event.target.checked)); }} />
                <span className="check__box" aria-hidden="true"><Icon name="check" /></span>
                <span>{item.label}{item.isAi && <span className="packing-item__ai">AI</span>}</span>
              </label>
              {canEdit && <button type="button" className="icon-btn icon-btn--sm icon-btn--danger packing-item__delete"
                aria-label={`${item.label} törlése`} disabled={pending !== null} onClick={() => deleteItem(item)}><Icon name="x" /></button>}
            </li>)}
          </ul>
        </section>;
      })}
    </div>}
    {notices.length > 0 && <ToastRegion>{notices.map((notice) => <Toast key={notice.id} notice={notice} actionDisabled={pending !== null} />)}</ToastRegion>}
  </div>;
}
