import { useEffect, useState } from 'react';
import { ApiError, tokenStorage } from '../api/client.ts';
import { confirmPasswordReset, login, register, requestPasswordReset } from '../api/auth.ts';
import { Icon, Doodle } from '../components/Graphics.tsx';

export function AuthRequired() {
  return <main className="auth-required"><div className="auth-required__card"><Doodle name="plane" className="doodle auth-required__art" /><p className="eyebrow">AI útitervtervező</p><h1>Az ötleteidhez csak egy fiók hiányzik.</h1><p>Az útiterv generálásához és a tervek mentéséhez jelentkezz be, vagy hozz létre egy ingyenes fiókot.</p><div className="button-row"><a className="btn btn--primary" href="#/register">Fiók létrehozása</a><a className="btn btn--ghost" href="#/login">Bejelentkezés</a></div><a className="link-arrow" href="#/dashboard">Vissza a kezdőoldalra</a></div></main>;
}

type AuthMode = 'login' | 'register' | 'forgot-password' | 'reset-password';

function PasswordResetForm({ reset, token }: { reset: boolean; token: string }) {
  const [error, setError] = useState('');
  const [message, setMessage] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const invalidLink = reset && !/^[a-f0-9]{64}$/.test(token);

  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError('');
    const form = new FormData(event.currentTarget);
    const password = String(form.get('newPassword') ?? '');
    if (reset && password !== form.get('passwordConfirm')) {
      setError('A két megadott jelszó nem egyezik.');
      return;
    }

    setSubmitting(true);
    try {
      const result = reset
        ? await confirmPasswordReset(token, password)
        : await requestPasswordReset(String(form.get('email')));
      if (reset) {
        tokenStorage.clear();
        window.history.replaceState(null, '', '#/reset-password');
      }
      setMessage(result.message);
    } catch (requestError) {
      setError(requestError instanceof ApiError
        ? Object.values(requestError.fields ?? {}).flat()[0] ?? requestError.message
        : 'Nem sikerült kapcsolódni a szerverhez.');
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <form className="auth-form" onSubmit={submit}>
      <header className="auth-form__head">
        <Doodle name="plane" className="doodle auth-form__doodle" />
        <h1 className="auth-form__title">{reset ? 'Új jelszó megadása' : 'Elfelejtetted a jelszavad?'}</h1>
        {!message && !invalidLink && <p className="auth-form__lead">
          {reset ? 'Adj meg egy legalább 8 karakteres új jelszót.' : 'Add meg a fiókod e-mail-címét, hogy visszaállító linket küldhessünk.'}
        </p>}
      </header>

      {invalidLink && <p className="form-alert" role="alert">A visszaállító link érvénytelen vagy hiányos.</p>}
      {error && <p className="form-alert" role="alert">{error}</p>}
      {message && <p role="status">{message}</p>}

      {!message && !invalidLink && (
        <>
          {reset ? (
            <>
              <div className="field">
                <label htmlFor="newPassword">Új jelszó</label>
                <input id="newPassword" name="newPassword" type="password" autoComplete="new-password" required minLength={8} maxLength={72} />
              </div>
              <div className="field">
                <label htmlFor="passwordConfirm">Új jelszó megerősítése</label>
                <input id="passwordConfirm" name="passwordConfirm" type="password" autoComplete="new-password" required minLength={8} maxLength={72} />
              </div>
            </>
          ) : (
            <div className="field">
              <label htmlFor="email">E-mail-cím</label>
              <input id="email" name="email" type="email" required autoComplete="email" placeholder="nev@pelda.hu" />
            </div>
          )}
          <button className="btn btn--primary btn--lg btn--block" disabled={submitting}>
            {submitting ? 'Folyamatban…' : reset ? 'Új jelszó mentése' : 'Visszaállító link kérése'}
          </button>
        </>
      )}

      {reset && !message && <p className="auth-form__switch"><a className="link-btn" href="#/forgot-password">Új visszaállító link kérése</a></p>}
      <p className="auth-form__switch"><a className="link-btn" href="#/login">Vissza a bejelentkezéshez</a></p>
    </form>
  );
}

export function AuthScreen({ initialMode, resetToken = '' }: { initialMode: AuthMode; resetToken?: string }) {
  const [mode, setMode] = useState(initialMode);
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [passwordVisible, setPasswordVisible] = useState(false);
  const [confirmVisible, setConfirmVisible] = useState(false);
  const [password, setPassword] = useState('');
  const [rememberMe, setRememberMe] = useState(true);

  useEffect(() => {
    setMode(initialMode);
    setError('');
    setPassword('');
  }, [initialMode]);

  const passwordLevel = password.length >= 12 && /[A-Za-z]/.test(password) && /\d/.test(password) ? 4
    : password.length >= 8 && /\d/.test(password) ? 3
      : password.length >= 6 ? 2
        : password.length > 0 ? 1 : 0;
  const passwordLabel = ['Adj meg egy jelszót', 'Gyenge', 'Közepes', 'Erős', 'Nagyon erős'][passwordLevel];

  const submit = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setError('');
    const form = new FormData(event.currentTarget);
    if (mode === 'register') {
      if (String(form.get('passwordConfirm')) !== password) {
        setError('A két megadott jelszó nem egyezik.');
        return;
      }
      if (!form.get('terms')) {
        setError('Az adatkezelési feltételek elfogadása kötelező.');
        return;
      }
    }
    setSubmitting(true);
    try {
      const response = mode === 'login'
        ? await login(String(form.get('email')), password, rememberMe)
        : await register(String(form.get('firstName')), String(form.get('lastName')), String(form.get('email')), String(form.get('password')));
      tokenStorage.set(response.token);
      const copy = sessionStorage.getItem('itinera:copy-shared-trip');
      const generate = sessionStorage.getItem('itinera:open-generator');
      sessionStorage.removeItem('itinera:open-generator');
      window.location.hash = copy ? '#/copy-shared' : generate ? '#/generate' : '#/dashboard';
    } catch (requestError) {
      setError(requestError instanceof ApiError ? requestError.message : 'Nem sikerült kapcsolódni a szerverhez.');
    } finally {
      setSubmitting(false);
    }
  };
  return (
    <main className="auth">
      <aside className="auth__visual">
        <div className="auth__visual-inner">
          <a className="brand" href="#/dashboard">
            <svg className="brand__mark" viewBox="0 0 32 32" aria-hidden="true"><rect width="32" height="32" rx="9" className="brand__mark-bg" /><path d="M9.5 22.5c0-4.2 13-2.8 13-8.2 0-3.6-4.6-4.6-6.5-4.8" className="brand__mark-route" /><circle cx="9.5" cy="22.5" r="2.4" className="brand__mark-dot" /><path d="M19 6.5a3 3 0 0 1 3 3c0 2.2-3 4.8-3 4.8s-3-2.6-3-4.8a3 3 0 0 1 3-3z" className="brand__mark-pin" /></svg>
            <span className="brand__name">Itinera</span>
          </a>

          <div className="auth__collage">
            <figure className="polaroid auth__polaroid auth__polaroid--main">
              <span className="tape tape--left" aria-hidden="true" />
              <span className="tape tape--right tape--sky" aria-hidden="true" />
              <div className="media polaroid__photo" data-label="Cinque Terre">
                <img src="https://images.unsplash.com/photo-1516483638261-f4dbaf036963?w=900&q=75&auto=format&fit=crop" alt="Színes házak a sziklaparton, Manarola, Cinque Terre" />
              </div>
              <figcaption className="polaroid__caption">Manarola, napfelkeltekor</figcaption>
            </figure>
            <figure className="polaroid auth__polaroid auth__polaroid--small">
              <span className="tape tape--center tape--rose" aria-hidden="true" />
              <div className="media polaroid__photo" data-label="Szantorini">
                <img src="https://images.unsplash.com/photo-1570077188670-e3a8d69ac5ff?w=600&q=75&auto=format&fit=crop" alt="Oia fehér házai naplementekor, Szantorini" />
              </div>
              <figcaption className="polaroid__caption">Oia – jövő nyáron?</figcaption>
            </figure>
            <span className="postmark auth__postmark" aria-hidden="true"><span className="postmark__ring"><span className="postmark__top">Itinera</span><strong className="postmark__main">2026</strong><span className="postmark__bottom">Budapest</span></span></span>
            <Doodle name="route" className="doodle auth__route" />
            <Doodle name="plane" className="doodle auth__plane" />
            <Doodle name="balloon" className="doodle auth__balloon" />
            <Doodle name="sun" className="doodle auth__sun" />
            <Doodle name="compass" className="doodle auth__compass" />
            <Doodle name="star" className="doodle auth__star" />
          </div>

          <div className="auth__quote">
            <p className="auth__slogan">Your journey, <em>thoughtfully</em> planned.</p>
            <p className="auth__quote-sub">Úti célok, napi programok, költségek és foglalások egy helyen, és ha elakadsz, az Itinera javasol egy útitervet.</p>
          </div>
          <p className="auth__caption"><Icon name="pin" className="icon" /> Manarola, Cinque Terre · 44,107° É, 9,729° K</p>
        </div>
      </aside>

      <section className="auth__panel">
        <div className="auth__card">
          <a className="brand auth__mobile-brand" href="#/dashboard">
            <svg className="brand__mark" viewBox="0 0 32 32" aria-hidden="true"><rect width="32" height="32" rx="9" className="brand__mark-bg" /><path d="M9.5 22.5c0-4.2 13-2.8 13-8.2 0-3.6-4.6-4.6-6.5-4.8" className="brand__mark-route" /><circle cx="9.5" cy="22.5" r="2.4" className="brand__mark-dot" /><path d="M19 6.5a3 3 0 0 1 3 3c0 2.2-3 4.8-3 4.8s-3-2.6-3-4.8a3 3 0 0 1 3-3z" className="brand__mark-pin" /></svg>
            <span className="brand__name">Itinera</span>
          </a>

          {initialMode === 'forgot-password' || initialMode === 'reset-password' ? (
            <PasswordResetForm reset={initialMode === 'reset-password'} token={resetToken} />
          ) : (
          <form className="auth-form" onSubmit={submit}>
            <header className="auth-form__head">
              <Doodle name={mode === 'login' ? 'plane' : 'balloon'} className="doodle auth-form__doodle" />
              <h1 className="auth-form__title">{mode === 'login' ? 'Üdv újra!' : 'Kezdjük el a tervezést'}</h1>
              <p className="auth-form__lead">{mode === 'login' ? 'Jelentkezz be, és folytasd ott, ahol a tervezést abbahagytad.' : 'Hozz létre egy fiókot pár másodperc alatt. Az útiterveidet mentheted és bármikor folytathatod.'}</p>
            </header>

            {error && <p className="form-alert" role="alert">{error}</p>}

            {mode === 'register' && (
              <div className="auth-name-grid">
                <div className="field">
                  <label htmlFor="lastName">Vezetéknév</label>
                  <input className="auth-name-input" id="lastName" name="lastName" type="text" required autoComplete="family-name" placeholder="pl. Kiss" />
                </div>
                <div className="field">
                  <label htmlFor="firstName">Keresztnév</label>
                  <input className="auth-name-input" id="firstName" name="firstName" type="text" required autoComplete="given-name" placeholder="pl. Anna" />
                </div>
              </div>
            )}

            <div className="field">
              <label htmlFor="email">E-mail-cím</label>
              <input id="email" name="email" type="email" required autoComplete="email" placeholder="nev@pelda.hu" />
            </div>

            <div className="field">
              {mode === 'login' ? (
                <div className="field__label-row"><label htmlFor="password">Jelszó</label><a className="link-btn" href="#/forgot-password">Elfelejtetted a jelszavad?</a></div>
              ) : <label htmlFor="password">Jelszó</label>}
              <div className="input-group">
                <input id="password" name="password" type={passwordVisible ? 'text' : 'password'} required minLength={8} value={password} onChange={(event) => setPassword(event.target.value)} autoComplete={mode === 'login' ? 'current-password' : 'new-password'} placeholder={mode === 'login' ? 'Legalább 8 karakter' : 'Legalább 8 karakter, egy szám'} />
                <button type="button" className="input-group__btn" onClick={() => setPasswordVisible((visible) => !visible)} aria-label={passwordVisible ? 'Jelszó elrejtése' : 'Jelszó megjelenítése'} aria-pressed={passwordVisible}><Icon name={passwordVisible ? 'eye-off' : 'eye'} /></button>
              </div>
              {mode === 'register' && (
                <div className="strength" data-level={passwordLevel} aria-live="polite">
                  {[1, 2, 3, 4].map((level) => <span className="strength__bar" key={level} />)}
                  <span className="strength__label">{passwordLabel}</span>
                </div>
              )}
            </div>

            {mode === 'register' && (
              <>
                <div className="field">
                  <label htmlFor="passwordConfirm">Jelszó megerősítése</label>
                  <div className="input-group">
                    <input id="passwordConfirm" name="passwordConfirm" type={confirmVisible ? 'text' : 'password'} required minLength={8} autoComplete="new-password" placeholder="Írd be újra a jelszót" />
                    <button type="button" className="input-group__btn" onClick={() => setConfirmVisible((visible) => !visible)} aria-label={confirmVisible ? 'Jelszó elrejtése' : 'Jelszó megjelenítése'} aria-pressed={confirmVisible}><Icon name={confirmVisible ? 'eye-off' : 'eye'} /></button>
                  </div>
                </div>
                <div className="field">
                  <label className="check">
                    <input type="checkbox" name="terms" />
                    <span className="check__box" aria-hidden="true"><Icon name="check" /></span>
                    <span>Elfogadom az <button type="button" className="link-btn" onClick={() => setError('Az adatkezelési feltételek részletei a regisztráció folyamatában érhetők el.')}>adatkezelési feltételeket</button>.</span>
                  </label>
                </div>
              </>
            )}

            {mode === 'login' && (
              <label className="check">
                <input type="checkbox" checked={rememberMe} onChange={(event) => setRememberMe(event.target.checked)} />
                <span className="check__box" aria-hidden="true"><Icon name="check" /></span>
                <span>Emlékezz rám ezen az eszközön</span>
              </label>
            )}

            <button className="btn btn--primary btn--lg btn--block" disabled={submitting}>
              {submitting ? 'Folyamatban…' : mode === 'login' ? 'Bejelentkezés' : 'Fiók létrehozása'}
            </button>

            <p className="auth-form__switch">
              {mode === 'login' ? 'Még nincs fiókod?' : 'Van már fiókod?'}{' '}
              <button type="button" className="link-btn" onClick={() => { setError(''); setPassword(''); setPasswordVisible(false); setConfirmVisible(false); setMode(mode === 'login' ? 'register' : 'login'); }}>
                {mode === 'login' ? 'Regisztrálj' : 'Jelentkezz be'}
              </button>
            </p>
          </form>
          )}
        </div>
      </section>
    </main>
  );
}
