import { useEffect, useState } from 'react';
import { createRoot } from 'react-dom/client';
import { ApiError, tokenStorage } from '../api/client.ts';
import { getSharedTrip, type SharedTrip } from '../api/sharing.ts';
import { Sprite } from '../landing/components/Primitives.jsx';
import SharedTripPage from './SharedTripPage.jsx';
import '../index.css';
import './shared.css';

const token = window.location.hash.slice(1);
const validToken = /^[A-Za-z0-9_-]{43}$/.test(token);
const home = () => window.location.assign('/');
document.documentElement.dataset.theme = localStorage.getItem('itinera:theme') ?? 'light';

export function SharedEntry() {
  const [trip, setTrip] = useState<SharedTrip>();
  const [status, setStatus] = useState(validToken ? 'loading' : 'notfound');
  useEffect(() => {
    if (!validToken) return;
    let active = true;
    getSharedTrip(token).then(({ trip }) => {
      if (!active) return;
      setTrip(trip);
      setStatus('ready');
    }, (cause: unknown) => {
      if (!active) return;
      const code = cause instanceof ApiError ? cause.status : 0;
      setStatus(({ 404: 'notfound', 410: 'expired', 403: 'private' } as Record<number, string>)[code] ?? 'error');
    });
    return () => { active = false; };
  }, []);

  function onAuth(mode: 'login' | 'register', { prompt, copyTripId, generate }: { prompt?: string; copyTripId?: string; generate?: boolean } = {}) {
    sessionStorage.removeItem('itinera:copy-shared-trip');
    sessionStorage.removeItem('itinera:open-generator');
    if (prompt) sessionStorage.setItem('itinera:prefill', prompt);
    if (copyTripId) sessionStorage.setItem('itinera:copy-shared-trip', copyTripId);
    if (generate && !tokenStorage.get()) sessionStorage.setItem('itinera:open-generator', 'true');
    const route = tokenStorage.get()
      ? copyTripId ? 'copy-shared' : generate ? 'generate' : 'dashboard'
      : mode;
    window.location.assign(`/#/${route}`);
  }

  return <><Sprite /><SharedTripPage token={token} trip={trip} status={status} onAuth={onAuth} onHome={home} /></>;
}

createRoot(document.getElementById('root')!).render(<SharedEntry />);
