import React, { useCallback, useEffect, useState } from 'react';
import { Sprite } from './components/Primitives.jsx';
import Header from './components/Header.jsx';
import Hero from './components/Hero.jsx';
import Footer from './components/Footer.jsx';
import { AppPreview, Destinations, Faq, Features, FinalCta, HowItWorks } from './components/Sections.jsx';

const THEME_KEY = 'itinera:theme';
const PREFILL_KEY = 'itinera:prefill';

function readTheme() {
  try {
    const saved = window.localStorage.getItem(THEME_KEY);
    if (saved === 'light' || saved === 'dark') return saved;
  } catch (err) { /* a tároló nem elérhető */ }
  return window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
}

/**
 * Az oldal belépési pontja a vendégeknek.
 *
 * onAuth(mode, options): a bejelentkezés / regisztráció indítása.
 *   mode: 'login' | 'register'
 *   options.prompt: a bemutatóban megírt leírás, amit a generátor a belépés után előtölthet
 * Az alapértelmezett viselkedés a #/login és #/register útvonalra navigál (mint a mockup hash-routere),
 * a leírást pedig a sessionStorage-ba menti, így a belépés utáni útiterv-generátor ki tudja tölteni.
 */
export default function App({ onAuth }) {
  const [theme, setTheme] = useState(readTheme);
  const [demoRequest, setDemoRequest] = useState(null);
  const [toast, setToast] = useState('');

  useEffect(() => {
    document.documentElement.setAttribute('data-theme', theme);
    try { window.localStorage.setItem(THEME_KEY, theme); } catch (err) { /* nincs teendő */ }
  }, [theme]);

  useEffect(() => {
    if (!toast) return undefined;
    const t = setTimeout(() => setToast(''), 5000);
    return () => clearTimeout(t);
  }, [toast]);

  const handleAuth = useCallback((mode, options = {}) => {
    if (onAuth) {
      onAuth(mode, options);
      return;
    }
    if (options.prompt) {
      try { window.sessionStorage.setItem(PREFILL_KEY, options.prompt); } catch (err) { /* nincs teendő */ }
    }
    window.location.hash = mode === 'register' ? '#/register' : '#/login';
    setToast(mode === 'register'
      ? 'Itt nyílik meg a regisztráció oldala. A leírásodat elmentettem a belépés utáni generátorhoz.'
      : 'Itt nyílik meg a bejelentkezés oldala.');
  }, [onAuth]);

  const planDestination = useCallback((prompt) => {
    setDemoRequest({ prompt, nonce: Date.now() });
    const demo = document.getElementById('demo');
    if (demo) demo.scrollIntoView({ behavior: 'smooth', block: 'center' });
  }, []);

  return (
    <div className="guest-landing">
      <Sprite />
      <a className="skip-link" href="#main">Ugrás a tartalomhoz</a>
      <Header theme={theme} onToggleTheme={() => setTheme((t) => (t === 'dark' ? 'light' : 'dark'))} onAuth={handleAuth} />
      <main id="main" tabIndex={-1}>
        <span id="top" />
        <Hero demoRequest={demoRequest} onAuth={handleAuth} />
        <HowItWorks />
        <Features />
        <AppPreview onAuth={handleAuth} />
        <Destinations onPlan={planDestination} />
        <Faq />
        <FinalCta onAuth={handleAuth} />
      </main>
      <Footer onAuth={handleAuth} />
      {toast && <p className="toast" role="status">{toast}</p>}
    </div>
  );
}
