import { DownwardSelectField } from '../components/DownwardSelectField.tsx';
import { EmptyState } from '../components/Panels.tsx';
import { useEffect, useRef, useState, type FormEvent } from 'react';
import { ApiError } from '../api/client.ts';
import { addCostParticipant, deleteExpense, saveExpense, type ExpenseDistribution, type ExpenseInput } from '../api/expenses.ts';
import { getTripDetail, type Trip, type TripDetail, type TripDetailExpense, type TripParticipant } from '../api/trips.ts';
import { formatTripMoney } from '../utils/money.ts';
import { Doodle, Icon, type IconName } from '../components/Graphics.tsx';

const categories: { id: string; label: string; icon: IconName }[] = [
  { id: 'stay', label: 'Szállás', icon: 'bed' },
  { id: 'transport', label: 'Közlekedés', icon: 'plane' },
  { id: 'food', label: 'Étkezés', icon: 'utensils' },
  { id: 'tickets', label: 'Programok és belépők', icon: 'ticket' },
  { id: 'shopping', label: 'Vásárlás', icon: 'bag' },
  { id: 'other', label: 'Egyéb', icon: 'wallet' },
];

const shortDate = new Intl.DateTimeFormat('hu-HU', { month: 'short', day: 'numeric', timeZone: 'UTC' });
const dates = new Intl.DateTimeFormat('hu-HU', { year: 'numeric', month: 'long', day: 'numeric', timeZone: 'UTC' });
const parseDay = (date: string) => new Date(`${date}T00:00:00Z`);

function BudgetFigure({ icon, label, value, text, negative }: {
  icon: IconName; label: string; value: string; text: string; negative?: boolean;
}) {
  return <div className="budget-figure">
    <p className="budget-figure__label"><Icon name={icon} className="icon icon--sm" />{label}</p>
    <p className={`budget-figure__value${negative ? ' is-negative' : ''}`}>{value}</p>
    <p className="budget-figure__sub">{text}</p>
  </div>;
}

type ExpenseEditor = { kind: 'form'; expense?: TripDetailExpense } | { kind: 'delete'; expense: TripDetailExpense };

export function BudgetSummary({ detail, onDetailUpdated }: {
  detail: TripDetail;
  onDetailUpdated: (detail: TripDetail) => void;
}) {
  const { trip, expenses, activities, currentParticipantId, participants, costLedger } = detail;
  const [filter, setFilter] = useState('all');
  const [scope, setScope] = useState('mine');
  const [editor, setEditor] = useState<ExpenseEditor | null>(null);
  const [pending, setPending] = useState(false);
  const [dialogError, setDialogError] = useState('');
  const [notice, setNotice] = useState('');
  const [refreshError, setRefreshError] = useState(false);
  const [today] = useState(() => new Date());
  const formatMoney = (amount: string | number) => formatTripMoney(amount, trip.currency);
  const budget = Number(trip.budget);
  const spent = Number(trip.totalSpent);
  const remaining = Math.round((budget - spent) * 100) / 100;
  const percentage = budget > 0 ? Math.round(spent / budget * 100) : spent > 0 ? 100 : 0;
  const cappedPercentage = Math.min(100, percentage);
  const todayUtc = Date.UTC(today.getFullYear(), today.getMonth(), today.getDate());
  const daysLeft = trip.status === 'upcoming' ? trip.dayCount
    : trip.status === 'ongoing' ? Math.min(trip.dayCount, Math.max(0, (parseDay(trip.endDate).getTime() - todayUtc) / 86400000 + 1)) : 0;
  const remainingText = remaining < 0 ? 'A keret túllépve' : daysLeft > 0
    ? `≈ ${formatMoney(Math.round(remaining / daysLeft * 100) / 100)} naponta a hátralévő ${daysLeft} napra`
    : 'Az utazás lezárult';
  const canEdit = trip.role === 'owner' || trip.role === 'editor';
  const scopedParticipantId = scope === 'mine' ? currentParticipantId : scope;
  const shareFor = (expense: TripDetailExpense, participantId: string) =>
    expense.shares.find((share) => share.participantId === participantId)?.amount ?? 0;
  const concerns = (expense: TripDetailExpense, id: string) => expense.paidById === id || shareFor(expense, id) > 0;
  const ownExpenses = expenses.filter((expense) => concerns(expense, currentParticipantId));
  const personalBalance = costLedger.balances.find(({ participantId }) => participantId === currentParticipantId);
  const ownCost = personalBalance?.share ?? 0;
  const paid = personalBalance?.paid ?? 0;
  const scopedExpenses = scope === 'all' ? expenses : expenses.filter((expense) => concerns(expense, scopedParticipantId));
  const totals = categories.map((category) => {
    const items = expenses.filter((expense) => expense.category === category.id);
    return { ...category, amount: items.reduce((sum, expense) => sum + Number(expense.amount), 0),
      count: scopedExpenses.filter((expense) => expense.category === category.id).length };
  });
  const activeFilter = totals.some(({ id, count }) => id === filter && count > 0) ? filter : 'all';
  const visibleExpenses = scopedExpenses.filter((expense) => activeFilter === 'all' || expense.category === activeFilter);
  const planned = activities.reduce((sum, activity) => sum + Number(activity.cost), 0);

  function openEditor(value: ExpenseEditor) {
    setDialogError('');
    setEditor(value);
  }

  async function submitExpense(event: FormEvent<HTMLFormElement>, distribution?: ExpenseDistribution) {
    event.preventDefault();
    if (!editor || !canEdit || pending) return;
    const form = new FormData(event.currentTarget);
    const read = (key: string) => String(form.get(key) ?? '').trim();
    const input = {
      title: read('title'), category: read('category'), expenseDate: read('expenseDate'),
      amount: Number(read('amount')), note: read('note') || null,
    };
    if (editor.kind === 'form' && !input.title) {
      setDialogError('Add meg, mire költöttél.');
      return;
    }
    setPending(true);
    setNotice('');
    setDialogError('');
    setRefreshError(false);
    try {
      if (editor.kind === 'delete') {
        await deleteExpense(trip.id, editor.expense.id);
      } else if (distribution) {
        const payload: ExpenseInput = { ...input, distribution };
        await saveExpense(trip.id, editor.expense?.id, payload);
        const allocation = distribution.allocation;
        const involvesSelected = (allocation.method === 'equal' ? allocation.participantIds.includes(scopedParticipantId)
          : allocation.shares.some((share) => share.participantId === scopedParticipantId && ('weight' in share || share.amount > 0)))
          || distribution.paidById === scopedParticipantId;
        if (!involvesSelected) setScope('all');
        if (activeFilter !== 'all') setFilter(input.category);
      }
      setNotice(editor.kind === 'delete' ? 'A kiadás törölve.' : 'A kiadás mentve.');
      setEditor(null);
      try {
        onDetailUpdated(await getTripDetail(trip.id));
      } catch {
        setRefreshError(true);
      }
    } catch (cause) {
      setDialogError(cause instanceof ApiError ? cause.message : 'A művelet nem sikerült.');
    } finally {
      setPending(false);
    }
  }

  return <div className="stack">
    {notice && <p className="form-note" role="status"><Icon name="check" />{notice}</p>}
    {refreshError && <p className="form-alert" role="alert">A módosítás mentve, de a kiadások nem tölthetők be újra. Frissítsd az oldalt.</p>}
    <section className="card budget-summary" aria-label="Költségvetési összesítés">
      <Doodle name="coins" className="doodle budget-summary__doodle" />
      <div className="budget-figures budget-figures--personal">
        <BudgetFigure icon="wallet" label="Teljes keret" value={formatMoney(budget)}
          text={`${trip.travelers} fő · ${trip.dayCount} nap · ${formatMoney(Math.round(budget / trip.travelers * 100) / 100)}/fő`} />
        <BudgetFigure icon="chart" label="Utazás összköltsége" value={formatMoney(spent)} text={`${expenses.length} tétel · a keret ${percentage}%-a`} />
        <BudgetFigure icon="user" label="Saját részem" value={formatMoney(ownCost)} text={`Általam fizetve: ${formatMoney(paid)}`} />
        <BudgetFigure icon="check" label={remaining < 0 ? 'Túllépés' : 'Fennmaradó összeg'}
          value={formatMoney(Math.abs(remaining))} text={remainingText} negative={remaining < 0} />
      </div>
      <div className="budget-meter">
        <div className={`bar bar--lg${remaining < 0 ? ' bar--over' : percentage >= 85 ? ' bar--warn' : ''}`}
          role="meter" aria-label={`A keret ${percentage}%-a elköltve`} aria-valuemin={0} aria-valuemax={100} aria-valuenow={cappedPercentage}>
          <span className="bar__fill" style={{ width: `${cappedPercentage}%` }} />
        </div>
        <div className="budget-meter__labels">
          <span>Elköltve: <strong>{formatMoney(spent)} ({percentage}%)</strong></span>
          <span>Keret: <strong>{formatMoney(budget)}</strong></span>
        </div>
      </div>
    </section>
    {remaining < 0 ? <div className="notice notice--danger" role="status">
      <Icon name="alert" />
      <div style={{ flex: 1 }}><strong>A kiadások {formatMoney(-remaining)} összeggel meghaladják a keretet.</strong></div>
      {canEdit && <a className="btn btn--ghost btn--sm" href={`#/trips/${trip.id}/edit`}>Keret módosítása</a>}
    </div> : percentage >= 85 && <div className="notice notice--warning" role="status">
      <Icon name="alert" /><div><strong>A keret {percentage}%-át már elköltötted.</strong><span>Még {formatMoney(remaining)} marad.</span></div>
    </div>}
    <CostLedger detail={detail} selectedId={scopedParticipantId} formatMoney={formatMoney} onSelect={(id) => {
      setScope(id === currentParticipantId ? 'mine' : id);
      setFilter('all');
    }} />
    <div className="budget-layout">
      <section className="panel receipt" aria-labelledby="budget-expenses-title">
        <header className="panel__head">
          <h2 className="panel__title" id="budget-expenses-title">Kiadások</h2>
          {canEdit && <button type="button" className="btn btn--primary btn--sm" disabled={pending || refreshError}
            onClick={() => openEditor({ kind: 'form' })}><Icon name="plus" className="icon icon--sm" />Új kiadás</button>}
        </header>
        {expenses.length > 0 && <div className="filter-chips" role="group" aria-label="Kiadások nézete">
          <button type="button" className={`filter-chip${scope === 'mine' ? ' is-active' : ''}`} aria-pressed={scope === 'mine'} onClick={() => { setScope('mine'); setFilter('all'); }}>Saját tételek ({ownExpenses.length})</button>
          <button type="button" className={`filter-chip${scope === 'all' ? ' is-active' : ''}`} aria-pressed={scope === 'all'} onClick={() => { setScope('all'); setFilter('all'); }}>Minden tétel ({expenses.length})</button>
        </div>}
        {scope !== 'mine' && scope !== 'all' && <p className="budget-scope">
          <Icon name="user" className="icon icon--sm" />
          <strong>{participants.find(({ id }) => id === scopedParticipantId)?.displayName ?? 'Kiválasztott utazó'}</strong>
        </p>}
        {scopedExpenses.length > 0 && <div className="filter-chips" role="group" aria-label="Szűrés kategória szerint">
          {[{ id: 'all', label: 'Összes kategória', count: scopedExpenses.length }, ...totals.filter((category) => category.count > 0)].map((category) =>
            <button type="button" key={category.id} className={`filter-chip${activeFilter === category.id ? ' is-active' : ''}`}
              aria-pressed={activeFilter === category.id} onClick={() => setFilter(category.id)}>{category.label} ({category.count})</button>)}
        </div>}
        {visibleExpenses.length > 0 ? <ul className="expense-list">
          {visibleExpenses.map((expense) => {
            const category = categories.find(({ id }) => id === expense.category) ?? categories[5];
            return <li className={`expense-row${canEdit ? ' expense-row--editable' : ''}`} key={expense.id}>
              <time className="expense-row__date" dateTime={expense.expenseDate}>{shortDate.format(parseDay(expense.expenseDate))}</time>
              <div className="expense-row__main"><p className="expense-row__title">{expense.title}</p>
                <p className="expense-row__note">Fizette: {expense.paidById === currentParticipantId ? 'Én' : expense.paidBy}</p>
                {expense.note && <p className="expense-row__note">{expense.note}</p>}
              </div>
              <span className="expense-row__cat"><span className="chip"><Icon name={category.icon} />{category.label}</span></span>
              <span className="expense-row__amount">
                {formatMoney(expense.amount)}
                <span className="expense-row__note expense-row__personal">{scope === 'mine' || scope === 'all' ? 'Saját rész' : 'Utazó része'}: {formatMoney(shareFor(expense, scope === 'all' ? currentParticipantId : scopedParticipantId))}</span>
              </span>
              {canEdit && <div className="expense-row__actions">
                <button type="button" className="icon-btn icon-btn--sm" disabled={pending || refreshError}
                  aria-label={`${expense.title} szerkesztése`} onClick={() => openEditor({ kind: 'form', expense })}><Icon name="edit" /></button>
                <button type="button" className="icon-btn icon-btn--sm icon-btn--danger" disabled={pending || refreshError}
                  aria-label={`${expense.title} törlése`} onClick={() => openEditor({ kind: 'delete', expense })}><Icon name="trash" /></button>
              </div>}
            </li>;
          })}
        </ul> : <EmptyState compact heading="h3" art={<Icon name="wallet" />} title={expenses.length ? (scope === 'mine' ? 'Nincs saját kiadásod' : 'Ehhez az utazóhoz még nincs kiadás') : 'Még nincs rögzített kiadás'}
          text={canEdit && expenses.length === 0 ? 'Vedd fel a foglalásokat és a helyszíni költéseket, és a keret automatikusan frissül.' : undefined}
          actions={canEdit && expenses.length === 0 && <button type="button" className="btn btn--primary btn--sm" disabled={pending || refreshError}
            onClick={() => openEditor({ kind: 'form' })}><Icon name="plus" className="icon icon--sm" />Első kiadás rögzítése</button>} />}
      </section>
      <section className="panel">
        <header className="panel__head"><h2 className="panel__title">Kategóriák szerint</h2></header>
        <div className="cat-bars">
          {totals.map(({ id, amount, label, icon }) => {
            const share = spent > 0 ? amount / spent * 100 : 0;
            return <div className={`cat-bar${amount ? '' : ' is-empty'}`} key={id}>
              <div className="cat-bar__head">
                <span className="cat-bar__name"><Icon name={icon} />{label}</span>
                <span className="cat-bar__value"><strong>{formatMoney(amount)}</strong> · {Math.round(share)}%</span>
              </div>
              <div className="bar" aria-hidden="true"><span className="bar__fill" style={{ width: `${Math.min(share, 100)}%` }} /></div>
            </div>;
          })}
        </div>
        {planned > 0 && <div className="notice notice--info planned-note">
          <Icon name="info" /><div><strong>A programokhoz tervezett költség: {formatMoney(planned)}</strong>
            <span>Ez becslés a napi útitervből. Kiadásként akkor jelenik meg, ha külön rögzíted.</span>
          </div>
        </div>}
      </section>
    </div>
    {editor && <ExpenseDialog editor={editor} currency={trip.currency}
      participants={participants} currentParticipantId={currentParticipantId}
      onAddParticipant={async (name) => {
        const participant = await addCostParticipant(trip.id, name);
        if (!participants.some(({ id }) => id === participant.id)) {
          onDetailUpdated({
            ...detail,
            participants: [...participants, participant],
            costLedger: {
              ...costLedger,
              balances: [...costLedger.balances, {
                participantId: participant.id, displayName: participant.displayName, paid: 0, share: 0, balance: 0,
              }].sort((a, b) => a.displayName.localeCompare(b.displayName, 'hu')),
            },
          });
        }
        return participant;
      }}
      defaultCategory={activeFilter === 'all' ? 'food' : activeFilter}
      pending={pending} error={dialogError} onClose={() => setEditor(null)} onSubmit={submitExpense} />}
  </div>;
}

function DebtProfile({ name, label, tone, receives = false }: { name: string; label: string; tone: number; receives?: boolean }) {
  const initials = name.trim().split(/\s+/).slice(0, 2)
    .map((part) => Array.from(part)[0]).join('').toLocaleUpperCase('hu') || '?';
  return <div className={`pass__party${receives ? ' pass__party--to' : ''}`}>
    <span className="ledger-avatar" data-tone={tone} aria-hidden="true">{initials}</span>
    <span><small>{receives ? 'Kapja' : 'Tartozik'}</small><strong>{label}</strong></span>
  </div>;
}

function CostLedger({ detail, selectedId, formatMoney, onSelect }: {
  detail: TripDetail;
  selectedId: string;
  formatMoney: (amount: number) => string;
  onSelect: (id: string) => void;
}) {
  const { costLedger: { balances, debts }, currentParticipantId } = detail;
  const nameOf = (id: string) => balances.find(({ participantId }) => participantId === id)?.displayName ?? 'Utazó';
  const label = (id: string) => id === currentParticipantId ? `${nameOf(id)} (én)` : nameOf(id);
  const toneOf = (id: string) => Math.max(0, balances.findIndex(({ participantId }) => participantId === id)) % 4;
  const visibleDebts = selectedId === 'all' ? debts : debts.filter(({ debtorId, creditorId }) => debtorId === selectedId || creditorId === selectedId);

  return <div className="cost-ledger">
    <section className="panel cost-ledger__roster" aria-labelledby="cost-ledger-title">
      <header className="panel__head cost-ledger__head">
        <h2 className="panel__title cost-ledger__title" id="cost-ledger-title">
          <Icon name="users" className="icon icon--sm" />Utazók egyenlege
        </h2>
        <DownwardSelectField className="cost-ledger__picker" id="cost-ledger-person" label="Szűrés utazó szerint" value={selectedId} onChange={onSelect}
          options={[{ value: 'all', label: 'Összes utazó' }, ...balances.map(({ participantId }) => ({ value: participantId, label: label(participantId) }))]} />
      </header>
      <ul className="timeline cost-ledger__timeline">
        {balances.map(({ participantId, displayName, share, paid, balance }) => {
          const state = balance < 0 ? 'owes' : balance > 0 ? 'owed' : 'even';
          const initial = Array.from(displayName.trim())[0]?.toLocaleUpperCase('hu') || '?';
          return <li className="tl-item" key={participantId}>
            <div className="tl-item__rail" aria-hidden="true">
              <span className={`tl-dot ${participantId === currentParticipantId ? 'tl-dot--food' : 'tl-dot--culture'}`}>{initial}</span>
            </div>
            <div className="tl-card">
              <p className="tl-card__title">{label(participantId)}</p>
              <dl className="cost-ledger__details">
                <div><dt>Rá eső rész</dt><dd>{formatMoney(share)}</dd></div>
                <div><dt>Fizetett</dt><dd>{formatMoney(paid)}</dd></div>
                <div className="cost-ledger__balance" data-state={state}>
                  <dt>{state === 'owes' ? 'Fizetendő' : state === 'owed' ? 'Visszajár' : 'Egyenleg'}</dt>
                  <dd>{state === 'even' ? 'Rendezve' : formatMoney(Math.abs(balance))}</dd>
                </div>
              </dl>
            </div>
          </li>;
        })}
      </ul>
    </section>
    <section className="panel cost-ledger__transfers" aria-labelledby="cost-ledger-debts">
      <header className="panel__head">
        <h2 className="panel__title cost-ledger__title" id="cost-ledger-debts">
          <Icon name="wallet" className="icon icon--sm" />Tartozások
        </h2>
      </header>
      {visibleDebts.length ? <ul className="cost-ledger__debt-list">
        {visibleDebts.map(({ debtorId, creditorId, amount }) => <li className="pass" key={`${debtorId}:${creditorId}`}>
          <span className="pass__notch pass__notch--top" aria-hidden="true" />
          <span className="pass__notch pass__notch--bottom" aria-hidden="true" />
          <div className="pass__main">
            <DebtProfile name={nameOf(debtorId)} label={label(debtorId)} tone={toneOf(debtorId)} />
            <span className="pass__route"><Icon name="arrow-right" className="icon icon--sm" /></span>
            <DebtProfile name={nameOf(creditorId)} label={label(creditorId)} tone={toneOf(creditorId)} receives />
          </div>
          <div className="pass__stub"><small>Összeg</small><strong>{formatMoney(amount)}</strong></div>
        </li>)}
      </ul> : <p className="cost-ledger__empty">
        <Icon name={detail.expenses.length ? 'check' : 'info'} className="icon icon--sm" />
        {detail.expenses.length ? 'Nincs fennálló tartozás ebben a nézetben.' : 'Még nincs rögzített kiadás.'}
      </p>}
    </section>
  </div>;
}

function BudgetTrip({ tripId, onTripUpdated }: { tripId: string; onTripUpdated: (trip: Trip) => void }) {
  const [detail, setDetail] = useState<TripDetail>();
  const [error, setError] = useState('');
  useEffect(() => {
    let active = true;
    getTripDetail(tripId).then(
      (result) => { if (active) setDetail(result); },
      (cause: unknown) => {
        if (active) setError(cause instanceof ApiError ? cause.message : 'A költségvetés nem tölthető be.');
      },
    );
    return () => { active = false; };
  }, [tripId]);
  if (error) return <EmptyState status="alert" art={<Doodle name="coins" />} title="A költségvetés nem érhető el" text={error}
    actions={<a className="btn btn--primary" href="#/trips">Vissza az utazásokhoz</a>} />;
  if (!detail) return <EmptyState status="status" text="A költségvetés betöltése…" art={<span className="spinner" />} />;
  return <BudgetSummary detail={detail} onDetailUpdated={(updated) => { setDetail(updated); onTripUpdated(updated.trip); }} />;
}

export function BudgetPage({ trips, requestedTrip, loading, error, onTripUpdated }: {
  trips: Trip[]; requestedTrip?: string; loading: boolean; error: string | null; onTripUpdated: (trip: Trip) => void;
}) {
  const sortedTrips = [...trips].sort((a, b) => a.startDate.localeCompare(b.startDate));
  const activeTrip = sortedTrips.find((trip) => trip.id === requestedTrip) ??
    sortedTrips.find((trip) => trip.status === 'ongoing') ??
    sortedTrips.find((trip) => trip.status === 'upcoming') ??
    sortedTrips.at(-1);
  return <section className="view" data-view="budget">
    <header className="view-head">
      <div>
        <p className="eyebrow">Költségvetés-tervező</p><h1 className="view-title">Kiadások és keretek</h1>
        <p className="view-sub">Kövesd a kiadásaidat, a fennmaradó keretet és a kategóriák szerinti bontást.</p>
      </div>
      <DownwardSelectField className="trip-picker" label="Utazás" value={activeTrip?.id ?? ''} disabled={!activeTrip}
        options={sortedTrips.map((trip) => ({
          value: trip.id, label: `${trip.name} · ${dates.formatRange(parseDay(trip.startDate), parseDay(trip.endDate))}`,
        }))} onChange={(id) => window.location.assign(`#/budget/${id}`)} />
      <Doodle name="coins" className="doodle view-head__doodle view-head__doodle--coins" />
    </header>
    {activeTrip ? <BudgetTrip key={activeTrip.id} tripId={activeTrip.id} onTripUpdated={onTripUpdated} /> :
      error ? <EmptyState status="alert" art={<Doodle name="coins" />} title="Az utazások nem tölthetők be" text={error} /> :
      loading ? <EmptyState status="status" text="Utazások betöltése…" art={<span className="spinner" />} /> :
      <EmptyState art={<Doodle name="coins" />} title="Még nincs utazásod"
        text="Hozz létre egy utazást, hogy itt követhesd a költségeit."
        actions={<a href="#/trips/new" className="btn btn--primary"><Icon name="plus" className="icon icon--sm" />Új utazás</a>} />}
  </section>;
}

function calculateExpenseShares(total: number, selected: string[], manual: Record<string, string>) {
  const shares = new Map<string, number>();
  const automatic: string[] = [];
  let remaining = total;
  // Az oszthatatlan fillérek ugyanabban a sorrendben kerülnek kiosztásra, mint a szerveren.
  for (const id of selected.slice().sort()) {
    if (manual[id] === undefined || manual[id] === '') {
      automatic.push(id);
    } else {
      const share = Math.max(0, Math.round(Number(manual[id]) * 100));
      shares.set(id, share);
      remaining -= share;
    }
  }
  if (automatic.length > 0) {
    const available = Math.max(0, remaining);
    const base = Math.floor(available / automatic.length);
    const remainder = available % automatic.length;
    automatic.forEach((id, index) => shares.set(id, base + (index < remainder ? 1 : 0)));
  }
  return shares;
}

function calculateRatioShares(total: number, recipients: { participantId: string; weight: number }[]) {
  const sum = recipients.reduce((value, recipient) => value + BigInt(recipient.weight), 0n);
  let cumulative = 0n;
  let assigned = 0n;
  const result = new Map<string, number>();
  // Részösszegeket kerekítünk, így az utolsó résznél pontosan elfogy a teljes összeg.
  for (const { participantId, weight } of recipients) {
    cumulative += BigInt(weight);
    const next = (BigInt(total) * cumulative * 2n + sum) / (sum * 2n);
    result.set(participantId, Number(next - assigned));
    assigned = next;
  }
  return result;
}

function ExpenseDialog({ editor, currency, defaultCategory, participants, currentParticipantId, pending, error, onClose, onSubmit, onAddParticipant }: {
  editor: ExpenseEditor;
  currency: string;
  defaultCategory: string;
  participants: TripParticipant[];
  currentParticipantId: string;
  onAddParticipant: (name: string) => Promise<TripParticipant>;
  pending: boolean;
  error: string;
  onClose: () => void;
  onSubmit: (event: FormEvent<HTMLFormElement>, distribution?: ExpenseDistribution) => void;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  const [today] = useState(() => new Intl.DateTimeFormat('sv-SE').format(new Date()));
  const deleting = editor.kind === 'delete';
  const expense = editor.expense;
  const [category, setCategory] = useState(expense?.category ?? defaultCategory);
  const [payer, setPayer] = useState(expense?.paidById ?? currentParticipantId);
  const [sharing, setSharing] = useState((expense?.shares.length ?? 0) > 1);
  const [beneficiary, setBeneficiary] = useState(expense?.shares[0]?.participantId ?? currentParticipantId);
  const [method, setMethod] = useState<'equal' | 'exact' | 'ratio'>(expense?.splitMethod ?? 'equal');
  const [selected, setSelected] = useState(() => expense?.shares.map(({ participantId }) => participantId) ?? [currentParticipantId]);
  const [amount, setAmount] = useState(expense ? String(expense.amount) : '');
  const [amounts, setAmounts] = useState<Record<string, string>>(() =>
    Object.fromEntries((expense?.splitMethod === 'exact' ? expense.shares.slice(0, -1) : [])
      .map(({ participantId, amount }) => [participantId, String(amount)])));
  const [weights, setWeights] = useState<Record<string, string>>(() =>
    Object.fromEntries(expense?.shares.filter(({ weight }) => weight !== undefined)
      .map(({ participantId, weight }) => [participantId, String(weight)]) ?? []));
  const [guestName, setGuestName] = useState('');
  const [addingGuest, setAddingGuest] = useState(false);
  const [guestError, setGuestError] = useState('');
  const [allocationError, setAllocationError] = useState('');
  const busy = pending || addingGuest;

  const totalCents = Math.max(0, Math.round(Number(amount) * 100));
  const recipients = sharing ? selected : [beneficiary];
  const exact = sharing && recipients.length > 1 && method === 'exact';
  const proportional = sharing && recipients.length > 1 && method === 'ratio';
  const weightedRecipients = recipients.slice().sort().map((participantId) => ({ participantId, weight: Number(weights[participantId] ?? '1') }));
  const weightsValid = weightedRecipients.every(({ weight }) => Number.isInteger(weight) && weight >= 1 && weight <= 1000000);
  const shares = proportional
    ? (weightsValid ? calculateRatioShares(totalCents, weightedRecipients) : new Map<string, number>())
    : calculateExpenseShares(totalCents, recipients, exact ? amounts : {});
  const overAllocated = exact && [...shares.values()].reduce((sum, value) => sum + value, 0) > totalCents;

  function changeSharing(enabled: boolean) {
    setSharing(enabled);
    setAllocationError('');
  }

  function changeShare(id: string, value: string) {
    setAmounts((current) => {
      const next = { ...current };
      delete next[id];
      // Maradjon legalább egy automatikus rész. Ha az utolsót írjuk át,
      // a legrégebben megadott rész veszi át az automatikus számítást.
      const fixed = Object.keys(next).filter((key) => selected.includes(key) && next[key] !== '');
      if (value !== '' && fixed.length >= selected.length - 1) delete next[fixed[0]];
      next[id] = value;
      return next;
    });
    setAllocationError('');
  }

  function toggleParticipant(id: string) {
    const next = selected.includes(id) ? selected.filter((participant) => participant !== id) : [...selected, id];
    setSelected(next);
    setAmounts((current) => {
      const kept = Object.entries(current).filter(([key, value]) => next.includes(key) && value !== '');
      return Object.fromEntries(kept.length >= next.length ? kept.slice(1) : kept);
    });
    setAllocationError('');
  }

  async function addGuest() {
    const name = guestName.trim();
    if (!name || busy) return;
    setGuestError('');
    setAddingGuest(true);
    try {
      await onAddParticipant(name);
      setGuestName('');
      setAllocationError('');
    } catch (cause) {
      setGuestError(cause instanceof ApiError ? cause.message : 'Az útitárs hozzáadása nem sikerült.');
    } finally {
      setAddingGuest(false);
    }
  }

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy) return;
    if (deleting) {
      onSubmit(event);
      return;
    }
    if (!recipients.length || !recipients[0]) {
      setAllocationError('Válassz ki legalább egy utazót.');
      return;
    }
    const allocation: ExpenseDistribution['allocation'] = proportional
      ? { method: 'ratio', shares: weightedRecipients }
      : exact
        ? { method: 'exact', shares: [...shares].map(([participantId, value]) => ({ participantId, amount: value / 100 })) }
        : { method: 'equal', participantIds: recipients };
    if (overAllocated || (proportional && !weightsValid)) return;
    setAllocationError('');
    onSubmit(event, { paidById: payer, allocation });
  }

  const participantLabel = (person: TripParticipant) => person.id === currentParticipantId
    ? `${person.displayName} (én)` : person.displayName;
  useEffect(() => {
    const dialog = ref.current;
    dialog?.showModal();
    return () => dialog?.close();
  }, []);

  return <dialog ref={ref} className={`modal${deleting ? ' modal--sm' : ''}`} aria-labelledby="expense-dialog-title"
    onCancel={(event) => { event.preventDefault(); if (!busy) onClose(); }}>
    <form className="modal__inner" onSubmit={submit}>
      <header className="modal__head">
        <h2 className="modal__title" id="expense-dialog-title">{deleting ? 'Biztosan törlöd?' : expense ? 'Kiadás szerkesztése' : 'Új kiadás'}</h2>
        <button type="button" className="icon-btn" aria-label="Bezárás" disabled={busy} onClick={onClose}><Icon name="x" /></button>
      </header>
      <div className="modal__body">
        {error && <p className="form-alert" role="alert">{error}</p>}
        {deleting ? <p className="confirm__message">Törlöd ezt a kiadást? {editor.expense.title}</p> : <div className="form-grid">
          <div className="field field--full">
            <label htmlFor="ef-title">Megnevezés <span className="req" aria-hidden="true">*</span></label>
            <input id="ef-title" name="title" maxLength={100} defaultValue={expense?.title} required placeholder="pl. Múzeumbelépők" />
          </div>
          <div className="field field--full">
            <label htmlFor="ef-amount">Összeg <span className="label-suffix">{currency}</span> <span className="req" aria-hidden="true">*</span></label>
            <input id="ef-amount" name="amount" type="number" min="0.01" max="9999999999.99" step="0.01" inputMode="decimal"
              value={amount} onChange={(event) => { setAmount(event.target.value); setAllocationError(''); }} required placeholder="0" />
          </div>
          <fieldset className="field field--full expense-allocation" disabled={busy}>
            <legend className="visually-hidden">Költségmegosztás</legend>
            <p className="form-section__title expense-allocation__title" aria-hidden="true"><Icon name="wallet" />Költségmegosztás</p>
            <div className="segmented segmented--wide expense-allocation__mode" role="group" aria-label="Kihez tartozik a kiadás?">
              <button type="button" className={`segmented__btn${!sharing ? ' is-active' : ''}`} aria-pressed={!sharing} onClick={() => changeSharing(false)}>
                <Icon name="user" className="icon icon--sm" />Egy utazó
              </button>
              <button type="button" className={`segmented__btn${sharing ? ' is-active' : ''}`} aria-pressed={sharing} onClick={() => changeSharing(true)}>
                <Icon name="users" className="icon icon--sm" />Megosztva
              </button>
            </div>
            <div className="form-grid">
              <DownwardSelectField id="ef-payer" label="Ki fizette?" value={payer} disabled={busy} onChange={setPayer}
                options={participants.map((person) => ({ value: person.id, label: participantLabel(person) }))} />
              {sharing ? <DownwardSelectField key="method" id="ef-method" label="Felosztás módja" value={method} disabled={busy}
                options={[{ value: 'equal', label: 'Egyenlően' }, { value: 'exact', label: 'Egyedi összegek' }, { value: 'ratio', label: 'Arányosan' }]}
                onChange={(value) => {
                  setMethod(value === 'exact' || value === 'ratio' ? value : 'equal');
                  setAmounts({});
                  setAllocationError('');
                }} /> : <DownwardSelectField key="beneficiary" id="ef-beneficiary" label="Kit terhel a költség?" value={beneficiary} disabled={busy}
                options={participants.map((person) => ({ value: person.id, label: participantLabel(person) }))}
                onChange={(id) => {
                  setBeneficiary(id);
                  if (selected.length === 1) setSelected([id]);
                }} />}
            </div>
            {!sharing && amount && <div className="expense-allocation__total">
              <span>A kiválasztott utazó része</span>
              <strong className="expense-allocation__preview">{formatTripMoney(totalCents / 100, currency)}</strong>
            </div>}
            {sharing && <>
            <p className="field-help">{method === 'exact'
              ? 'A kézzel megadott részek után a maradék automatikusan eloszlik a többi kijelölt utazó között.'
              : method === 'ratio'
                ? 'Adj meg pozitív egész arányokat. Például 1 és 2 esetén a második utazó kétszer annyit vállal.'
                : 'Jelöld be az utazókat. A rájuk eső rész az összeg megadása után jelenik meg.'}</p>
            <div className="expense-allocation__people">
              {participants.map((person) => <div className="expense-allocation__person" key={person.id}>
                <label className="check">
                  <input type="checkbox" checked={selected.includes(person.id)} onChange={() => toggleParticipant(person.id)} />
                  <span className="check__box" aria-hidden="true"><Icon name="check" /></span>
                  <span>{participantLabel(person)}</span>
                </label>
                {selected.includes(person.id) && (proportional ? <div className="expense-allocation__weight">
                  <label>
                    <span>Arány</span>
                    <input type="number" min="1" max="1000000" step="1" required inputMode="numeric"
                      aria-label={`${participantLabel(person)} aránya`} value={weights[person.id] ?? '1'}
                      onChange={(event) => setWeights({ ...weights, [person.id]: event.target.value })} />
                  </label>
                  <span className="expense-allocation__result">
                    <span>Számított rész</span>
                    <strong className="expense-allocation__preview" aria-label={`${participantLabel(person)} számított része`}>
                      {amount && weightsValid ? formatTripMoney((shares.get(person.id) ?? 0) / 100, currency) : '–'}
                    </strong>
                  </span>
                </div> : exact ? <input type="number" min="0" max="9999999999.99" step="0.01" inputMode="decimal"
                  aria-label={`${participantLabel(person)} része (${currency})`}
                  placeholder={String((shares.get(person.id) ?? 0) / 100)}
                  value={amounts[person.id] ?? (amount ? String((shares.get(person.id) ?? 0) / 100) : '')}
                  onChange={(event) => changeShare(person.id, event.target.value)}
                  onBlur={() => {
                    if (amounts[person.id] !== '') return;
                    setAmounts((current) => Object.fromEntries(Object.entries(current).filter(([id]) => id !== person.id)));
                  }} /> : amount && <span className="expense-allocation__preview">
                    {formatTripMoney((shares.get(person.id) ?? 0) / 100, currency)}
                  </span>)}
              </div>)}
            </div>
            </>}
            {overAllocated ? <p className="field-error" role="alert">A kézzel megadott részek meghaladják a kiadás összegét.</p>
              : allocationError && <p className="field-error" role="alert">{allocationError}</p>}
            <details className="expense-allocation__add">
              <summary><Icon name="plus" className="icon icon--sm" />Útitárs hozzáadása</summary>
            <div className="expense-allocation__guest">
              <input type="text" aria-label="Útitárs neve" placeholder="Útitárs neve" maxLength={60} value={guestName}
                onChange={(event) => setGuestName(event.target.value)}
                onKeyDown={(event) => { if (event.key === 'Enter') { event.preventDefault(); void addGuest(); } }} />
              <button type="button" className="btn btn--secondary btn--sm" disabled={!guestName.trim() || busy} onClick={() => void addGuest()}>
                Hozzáadás
              </button>
            </div>
            {guestError ? <p className="field-error" role="alert">{guestError}</p> :
              <p className="field-help">A hozzáadott útitárs ennél az utazásnál minden kiadásban kiválasztható.</p>}
            </details>
          </fieldset>
          <DownwardSelectField id="ef-category" label="Kategória" name="category" value={category} disabled={busy} onChange={setCategory}
            options={categories.map(({ id, label }) => ({ value: id, label }))} />
          <div className="field">
            <label htmlFor="ef-date">Dátum <span className="req" aria-hidden="true">*</span></label>
            <input id="ef-date" name="expenseDate" type="date" defaultValue={expense?.expenseDate ?? today} required />
          </div>
          <div className="field">
            <label htmlFor="ef-note">Megjegyzés</label>
            <input id="ef-note" name="note" maxLength={240} defaultValue={expense?.note ?? ''} placeholder="pl. kártyával fizetve" />
          </div>
        </div>}
      </div>
      <footer className="modal__foot">
        <button type="button" className="btn btn--ghost" disabled={busy} onClick={onClose}>Mégse</button>
        <button type="submit" className={`btn ${deleting ? 'btn--danger' : 'btn--primary'}`} disabled={busy || (!deleting && (overAllocated || (proportional && !weightsValid)))}>
          {deleting ? (pending ? 'Törlés…' : 'Törlés') : (pending ? 'Mentés…' : 'Kiadás mentése')}
        </button>
      </footer>
    </form>
  </dialog>;
}
