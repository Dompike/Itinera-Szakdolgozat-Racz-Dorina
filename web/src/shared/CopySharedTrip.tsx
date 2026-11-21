import { useEffect, useRef, useState } from 'react';
import { ApiError } from '../api/client.ts';
import { copySharedTrip } from '../api/sharing.ts';
import { EmptyState } from '../components/Panels.tsx';

export function CopySharedTrip({ onCopied }: { onCopied: (tripId: string) => void }) {
  const request = useRef<ReturnType<typeof copySharedTrip> | null>(null);
  const [error, setError] = useState('');
  useEffect(() => {
    const token = sessionStorage.getItem('itinera:copy-shared-trip');
    if (!token && !request.current) {
      setError('A megosztási link hiányzik.');
      return;
    }
    request.current ??= copySharedTrip(token!);
    let active = true;
    request.current.then(({ tripId }) => {
      if (!active) return;
      sessionStorage.removeItem('itinera:copy-shared-trip');
      onCopied(tripId);
    }, (cause: unknown) => {
      if (!active) return;
      sessionStorage.removeItem('itinera:copy-shared-trip');
      setError(cause instanceof ApiError ? cause.message : 'Nem sikerült másolatot készíteni.');
    });
    return () => { active = false; };
  }, [onCopied]);

  return <section className="view">
    {error
      ? <EmptyState status="alert" title="A másolat nem készült el" text={error}
          actions={<a className="btn btn--ghost" href="#/trips">Vissza az utazásokhoz</a>} />
      : <EmptyState status="status" text="Az útiterv másolása…" art={<span className="spinner" />} />}
  </section>;
}
