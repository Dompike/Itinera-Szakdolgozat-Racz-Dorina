import { useEffect, useState } from 'react';
import { ApiError } from './api/client.ts';
import { getHealth } from './api/health.ts';

/** A kapcsolat-ellenőrzés lehetséges állapotai. */
type Status =
  | { kind: 'loading' }
  | { kind: 'ok' }
  | { kind: 'db-error' }
  | { kind: 'api-error'; message: string };

/** Lekérdezi a backend állapotát, és lefordítja a felület állapotára. */
async function fetchStatus(): Promise<Status> {
  try {
    const health = await getHealth();
    return health.database === 'ok' ? { kind: 'ok' } : { kind: 'db-error' };
  } catch (err) {
    if (err instanceof ApiError && err.status === 503) return { kind: 'db-error' };
    return { kind: 'api-error', message: err instanceof Error ? err.message : 'Ismeretlen hiba.' };
  }
}

/**
 * Kezdőoldal: egyelőre csak azt mutatja, hogy a frontend eléri-e a backendet,
 * a backend pedig az adatbázist. A mockup képernyői ide kerülnek majd át.
 */
export default function App() {
  const [status, setStatus] = useState<Status>({ kind: 'loading' });

  // Az oldal betöltésekor egyszer lefut. Ha a komponens közben eltűnik,
  // a későn érkező választ már nem írjuk be (cancelled).
  useEffect(() => {
    let cancelled = false;
    void fetchStatus().then((result) => {
      if (!cancelled) setStatus(result);
    });
    return () => {
      cancelled = true;
    };
  }, []);

  // Az „Újraellenőrzés” gomb eseménykezelője
  async function recheck() {
    setStatus({ kind: 'loading' });
    setStatus(await fetchStatus());
  }

  return (
    <main className="mx-auto flex min-h-screen max-w-xl flex-col justify-center gap-8 px-6 py-12">
      <header>
        <p className="text-sm font-semibold tracking-widest text-accent uppercase">Utazástervező</p>
        <h1 className="font-display text-5xl font-bold text-primary">Itinera</h1>
        <p className="mt-2 text-ink-2">A React-alkalmazás váza. Hamarosan ide költöznek a mockup képernyői.</p>
      </header>

      <section className="rounded-2xl border border-line bg-surface p-6 shadow-sm">
        <h2 className="mb-4 font-semibold">Kapcsolat állapota</h2>
        <ul className="space-y-2">
          <StatusRow
            label="Backend (REST API)"
            state={status.kind === 'loading' ? 'loading' : status.kind === 'api-error' ? 'error' : 'ok'}
          />
          <StatusRow
            label="Adatbázis (PostgreSQL)"
            state={status.kind === 'loading' ? 'loading' : status.kind === 'ok' ? 'ok' : 'error'}
          />
        </ul>

        {status.kind === 'api-error' && <p className="mt-4 text-sm text-danger">{status.message}</p>}
        {status.kind === 'db-error' && (
          <p className="mt-4 text-sm text-danger">
            A backend fut, de nem éri el az adatbázist. Ellenőrizd a DATABASE_URL értékét a backend/.env fájlban.
          </p>
        )}

        <button
          type="button"
          onClick={() => void recheck()}
          className="mt-6 rounded-full bg-primary px-5 py-2 font-semibold text-surface transition hover:bg-primary-hover"
        >
          Újraellenőrzés
        </button>
      </section>
    </main>
  );
}

type RowState = 'loading' | 'ok' | 'error';

/** Egy sor az állapotlistában: név + színes jelzés. */
function StatusRow({ label, state }: { label: string; state: RowState }) {
  const badge: Record<RowState, { text: string; className: string }> = {
    loading: { text: 'Ellenőrzés…', className: 'bg-line text-ink-2' },
    ok: { text: 'Működik', className: 'bg-success-tint text-success' },
    error: { text: 'Nem elérhető', className: 'bg-danger-tint text-danger' },
  };

  return (
    <li className="flex items-center justify-between">
      <span>{label}</span>
      <span className={`rounded-full px-3 py-1 text-sm font-medium ${badge[state].className}`}>{badge[state].text}</span>
    </li>
  );
}
