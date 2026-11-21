import { EmptyState } from '../components/Panels.tsx';
import { useState } from 'react';
import { ApiError, tokenStorage } from '../api/client.ts';
import { changePassword, deleteAccount, updateProfile, type User } from '../api/auth.ts';

export function ProfilePage({ user, onUserUpdated }: { user: User | null; onUserUpdated: (user: User) => void }) {
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);
  const [changingPassword, setChangingPassword] = useState(false);
  const [deleting, setDeleting] = useState(false);

  if (!user) return <section className="view"><EmptyState status="status" text="A profil adatainak betöltése…" art={<span className="spinner" />} /></section>;

  const saveProfile = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setSaving(true);
    setError('');
    setMessage('');
    const form = new FormData(event.currentTarget);
    try {
      const updated = await updateProfile({
        firstName: String(form.get('firstName')),
        lastName: String(form.get('lastName')),
        email: String(form.get('email')),
        homeCity: String(form.get('homeCity') || '') || null,
        defaultCurrency: String(form.get('defaultCurrency')),
        travelStyle: String(form.get('travelStyle') || '') || null,
        pace: String(form.get('pace') || '') || null,
        theme: String(form.get('theme')) as User['theme'],
      });
      onUserUpdated(updated);
      setMessage('A profil adatait elmentettük.');
    } catch (requestError) {
      setError(requestError instanceof ApiError ? requestError.message : 'A profil mentése nem sikerült.');
    } finally {
      setSaving(false);
    }
  };

  const changePasswordSubmit = async (event: React.FormEvent<HTMLFormElement>) => {
      event.preventDefault();
      setChangingPassword(true);
      setError('');
      setMessage('');
      const form = new FormData(event.currentTarget);
      const currentPassword = String(form.get('currentPassword'));
      const newPassword = String(form.get('newPassword'));
      const confirmPassword = String(form.get('confirmPassword'));
      if (newPassword !== confirmPassword) {
        setError('Az új jelszó és a megerősítés nem egyezik.');
        setChangingPassword(false);
        return;
      }
      try {
        const result = await changePassword(currentPassword, newPassword);
        setMessage(result.message);
        event.currentTarget.reset();
      } catch (requestError) {
        setError(requestError instanceof ApiError ? requestError.message : 'A jelszó módosítása nem sikerült.');
      } finally {
        setChangingPassword(false);
      }
    };

    const deleteAccountSubmit = async (event: React.FormEvent<HTMLFormElement>) => {
      event.preventDefault();
      setDeleting(true);
      setError('');
      setMessage('');
      const form = new FormData(event.currentTarget);
      try {
        await deleteAccount(String(form.get('password')));
        tokenStorage.clear();
        window.location.hash = '#/dashboard';
        window.location.reload();
      } catch (requestError) {
        setError(requestError instanceof ApiError ? requestError.message : 'A fiók törlése nem sikerült.');
      } finally {
        setDeleting(false);
      }
    };

    return (
      <section className="view" data-view="profile">
        <header className="view-head"><div><p className="eyebrow">Fiók és személyes adatok</p><h1 className="view-title">Profil és beállítások</h1></div></header>
        {message && <p className="notice notice--success">{message}</p>}
        {error && <p className="form-alert" role="alert">{error}</p>}
        <div className="profile-layout">
          <form className="panel profile-form" onSubmit={saveProfile}>
            <header className="panel__head"><h2 className="panel__title">Személyes adatok</h2></header>
            <div className="auth-name-grid">
              <div className="field"><label htmlFor="profileLastName">Vezetéknév</label><input className="auth-name-input" id="profileLastName" name="lastName" type="text" required defaultValue={user.lastName ?? ''} /></div>
              <div className="field"><label htmlFor="profileFirstName">Keresztnév</label><input className="auth-name-input" id="profileFirstName" name="firstName" type="text" required defaultValue={user.firstName ?? ''} /></div>
            </div>
            <div className="field"><label htmlFor="profileEmail">E-mail-cím</label><input id="profileEmail" name="email" type="email" required defaultValue={user.email} /></div>
            <div className="form-grid">
              <div className="field"><label htmlFor="profileHomeCity">Lakóhely</label><input id="profileHomeCity" name="homeCity" type="text" defaultValue={user.homeCity ?? ''} placeholder="pl. Budapest" /></div>
              <div className="field"><label htmlFor="profileCurrency">Alapértelmezett pénznem</label><select id="profileCurrency" name="defaultCurrency" defaultValue={user.defaultCurrency}><option value="HUF">HUF – Forint</option><option value="EUR">EUR – Euró</option><option value="USD">USD – Amerikai dollár</option><option value="GBP">GBP – Angol font</option><option value="CHF">CHF – Svájci frank</option></select></div>
              <div className="field"><label htmlFor="profileTravelStyle">Utazási stílus</label><select id="profileTravelStyle" name="travelStyle" defaultValue={user.travelStyle ?? ''}><option value="">Nem választott</option><option value="relax">Pihenős</option><option value="culture">Kulturális</option><option value="food">Gasztronómiai</option><option value="adventure">Kalandos</option><option value="romantic">Romantikus</option></select></div>
              <div className="field"><label htmlFor="profilePace">Tempó</label><select id="profilePace" name="pace" defaultValue={user.pace ?? ''}><option value="">Nem választott</option><option value="relaxed">Laza</option><option value="balanced">Kiegyensúlyozott</option><option value="intense">Intenzív</option></select></div>
              <div className="field"><label htmlFor="profileTheme">Megjelenés</label><select id="profileTheme" name="theme" defaultValue={user.theme}><option value="system">Rendszer</option><option value="light">Világos</option><option value="dark">Sötét</option></select></div>
            </div>
            <button className="btn btn--primary" disabled={saving}>{saving ? 'Mentés…' : 'Profil mentése'}</button>
          </form>

          <div className="profile-layout__side">
            <form className="panel profile-form" onSubmit={changePasswordSubmit}>
              <header className="panel__head"><h2 className="panel__title">Jelszó módosítása</h2></header>
              <div className="field"><label htmlFor="currentPassword">Jelenlegi jelszó</label><input id="currentPassword" name="currentPassword" type="password" required /></div>
              <div className="field"><label htmlFor="newPassword">Új jelszó</label><input id="newPassword" name="newPassword" type="password" required minLength={8} /></div>
              <div className="field"><label htmlFor="confirmPassword">Új jelszó megerősítése</label><input id="confirmPassword" name="confirmPassword" type="password" required minLength={8} /></div>
              <button className="btn btn--secondary" disabled={changingPassword}>{changingPassword ? 'Módosítás…' : 'Jelszó módosítása'}</button>
            </form>

            <form className="panel profile-form profile-form--danger" onSubmit={deleteAccountSubmit}>
              <header className="panel__head"><h2 className="panel__title">Fiók törlése</h2></header>
              <p className="profile-danger-text">A művelet végleges. Az utazásokhoz és személyes adatokhoz való hozzáférés törlődik.</p>
              <div className="field"><label htmlFor="deletePassword">Jelszó a törléshez</label><input id="deletePassword" name="password" type="password" required /></div>
              <button className="btn btn--danger" disabled={deleting}>{deleting ? 'Törlés…' : 'Fiók végleges törlése'}</button>
            </form>
          </div>
        </div>
      </section>
    );
  }
