import { useEffect, useState } from 'react';
import { ApiError } from '../api/client.ts';
import { getTripShare, revokeTripShare, saveTripShare, type ShareExpiry, type ShareOptions, type TripShare } from '../api/sharing.ts';
import ShareDialog from './ShareDialog.jsx';

export function TripShareDialog({ tripId, title, onClose }: { tripId: string; title: string; onClose: () => void }) {
  const [share, setShare] = useState<TripShare | null>(null);
  const [pending, setPending] = useState(true);
  const [error, setError] = useState('');
  const message = (cause: unknown) => cause instanceof ApiError ? cause.message : 'A megosztási beállítások nem érhetők el.';

  useEffect(() => {
    let active = true;
    getTripShare(tripId).then(
      (value) => { if (active) setShare(value); },
      (cause: unknown) => { if (active) setError(message(cause)); },
    ).finally(() => { if (active) setPending(false); });
    return () => { active = false; };
  }, [tripId]);

  async function update(request: () => Promise<TripShare>) {
    if (pending) return;
    setPending(true);
    setError('');
    try {
      setShare(await request());
    } catch (cause) {
      setError(message(cause));
    } finally {
      setPending(false);
    }
  }

  return <ShareDialog tripTitle={title}
    url={share?.token ? new URL(`/shared.html#${share.token}`, window.location.origin).href : ''}
    options={share?.options} expiry={share?.expiry} expiresAt={share?.expiresAt}
    pending={pending} error={error} onClose={onClose}
    onChange={(options: ShareOptions) => {
      if (share?.token) void update(() => saveTripShare(tripId, { ...share, options }));
      else if (share) setShare({ ...share, options });
    }}
    onExpiryChange={(expiry: ShareExpiry) => {
      if (share?.token) void update(() => saveTripShare(tripId, { ...share, expiry }));
      else if (share) setShare({ ...share, expiry });
    }}
    onCreateLink={() => { if (share) void update(() => saveTripShare(tripId, share)); }}
    onRevoke={() => { void update(() => revokeTripShare(tripId)); }}
  />;
}
