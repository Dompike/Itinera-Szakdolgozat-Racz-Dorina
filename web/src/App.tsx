import { destinationImageUrl, fallbackDestinationImage } from './utils/destinationImage.ts';
import { CopySharedTrip } from './shared/CopySharedTrip.tsx';
import { EmptyState } from './components/Panels.tsx';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { ApiError, tokenStorage } from './api/client.ts';
import { getCurrentUser, logout, type User } from './api/auth.ts';
import { getDestinations } from './api/destinations.ts';
import { getTrips, type Trip } from './api/trips.ts';
import GuestLanding from './landing/App.jsx';
import { Icon, Doodle, MockupSprite, type IconName } from './components/Graphics.tsx';
import { Dashboard, type DashboardData } from './pages/Dashboard.tsx';
import { AuthRequired, AuthScreen } from './pages/AuthScreen.tsx';
import { DestinationsPage } from './pages/DestinationsPage.tsx';
import { ProfilePage } from './pages/ProfilePage.tsx';
import { BudgetPage } from './pages/BudgetPage.tsx';
import { TripDetailPage } from './pages/TripDetailPage.tsx';
import { EditTripPage, TripFormPage } from './pages/TripFormPage.tsx';
import { TripsPage } from './pages/TripsPage.tsx';
import { tripDetailTabs } from './pages/tripDetailTabs.ts';

import { OverviewOnboarding } from './onboarding/OverviewOnboarding.tsx';
import { GeneratorPage, type GeneratorEntry } from './generator/GeneratorPage.tsx';

type View = 'dashboard' | 'trips' | 'trip-form' | 'trip-detail' | 'generate' | 'budget' | 'map' | 'destinations' | 'profile' | 'login' | 'register' | 'forgot-password' | 'reset-password' | 'copy-shared';

const navigation: { view: View; label: string; icon: IconName; tag?: string }[] = [
  { view: 'dashboard', label: 'Áttekintés', icon: 'compass' },
  { view: 'trips', label: 'Utazásaim', icon: 'suitcase' },
  { view: 'generate', label: 'Útiterv generálása', icon: 'sparkle', tag: 'AI' },
  { view: 'budget', label: 'Költségvetés', icon: 'wallet' },
  { view: 'map', label: 'Térkép', icon: 'map' },
  { view: 'destinations', label: 'Úticélok', icon: 'pin' },
];

const mobileNavigation: { view: View; label: string; icon: IconName }[] = [
  { view: 'dashboard', label: 'Áttekintés', icon: 'compass' },
  { view: 'trips', label: 'Utazások', icon: 'suitcase' },
  { view: 'generate', label: 'AI-terv', icon: 'sparkle' },
  { view: 'budget', label: 'Költségek', icon: 'wallet' },
  { view: 'profile', label: 'Profil', icon: 'user' },
];

function readView(route: string): View {
  const hash = route.replace(/^#\/?/, '').split('?')[0];
  if (hash === 'favorites') return 'destinations';
  if (hash === 'trips/new' || /^trips\/[^/]+\/edit$/.test(hash)) return 'trip-form';
  if (hash.startsWith('trips/')) return 'trip-detail';
  if (/^budget\/[^/]+$/.test(hash)) return 'budget';
  const value = hash as View;
  return navigation.some((item) => item.view === value) || ['trip-detail', 'trip-form', 'profile', 'login', 'register', 'forgot-password', 'reset-password', 'copy-shared'].includes(value) ? value : 'dashboard';
}

export default function App() {
  const [route, setRoute] = useState(() => window.location.hash);
  const view = readView(route);
  const navView = view === 'trip-detail' || view === 'trip-form' ? 'trips' : view;
  const [routePath, routeQuery] = route.replace(/^#\/?/, '').split('?');
  const [, tripId, tripTab] = routePath.split('/');
  const destinationSlug = new URLSearchParams(routeQuery).get('destination');
  const editing = view === 'trip-form' && tripTab === 'edit';
  const [mobileOpen, setMobileOpen] = useState(false);
  const [profileMenuOpen, setProfileMenuOpen] = useState(false);
  const [darkMode, setDarkMode] = useState(() => localStorage.getItem('itinera:theme') === 'dark');
  const [dashboardData, setDashboardData] = useState<DashboardData>({ user: null, trips: [], destinations: [], loading: true, error: null });
  function updateDestinationFavorite(slug: string, favorite: boolean) {
    setDashboardData((current) => ({
      ...current,
      destinations: current.destinations.map((destination) => destination.slug === slug
        ? { ...destination, isFavorite: favorite }
        : destination),
    }));
  }

  const [generatorEntry, setGeneratorEntry] = useState<GeneratorEntry | null>(null);
  const token = tokenStorage.get();
  const isAuthenticated = Boolean(token);

  const openCopiedTrip = useCallback((id: string) => {
    window.location.replace(`#/trips/${id}`);
    void getTrips().then((trips) => setDashboardData((current) => ({ ...current, trips }))).catch(() => {});
  }, []);

  function openDestinationPlanner(prompt: string, destinationSlug: string) {
    setGeneratorEntry({ prompt, mode: 'destination', destinationSlug });
    sessionStorage.removeItem('itinera:prefill');
    window.location.hash = '#/generate';
  }

  const openGenerator = (prompt: string) => {
    setGeneratorEntry({ prompt, mode: 'generate' });
    sessionStorage.removeItem('itinera:prefill');
    window.location.hash = '#/generate';
  };

  function openGeneratedTrip(id: string) {
    setGeneratorEntry(null);
    sessionStorage.removeItem('itinera:prefill');
    window.location.hash = `#/trips/${id}/itinerary`;
    void getTrips().then((trips) => setDashboardData((current) => ({ ...current, trips }))).catch(() => {});
  }

  const signOut = () => {
    void logout().finally(() => {
      tokenStorage.clear();
      sessionStorage.removeItem('itinera:prefill');
      sessionStorage.removeItem('itinera:copy-shared-trip');
      sessionStorage.removeItem('itinera:open-generator');
      setGeneratorEntry(null);
      window.location.hash = '#/';
    });
  };

  useEffect(() => {
    if (!isAuthenticated) {
      setDashboardData({ user: null, trips: [], destinations: [], loading: false, error: 'Az áttekintéshez jelentkezz be.' });
      return;
    }
    let active = true;
    setDashboardData({ user: null, trips: [], destinations: [], loading: true, error: null });
    Promise.all([getCurrentUser(), getTrips(), getDestinations()])
      .then(([user, trips, destinations]) => {
        if (active) setDashboardData({ user, trips, destinations, loading: false, error: null });
      })
      .catch((error: unknown) => {
        if (!active) return;
        const message = error instanceof ApiError ? error.message : 'Az áttekintés adatai nem tölthetők be.';
        setDashboardData({ user: null, trips: [], destinations: [], loading: false, error: message });
      });
    return () => { active = false; };
  }, [isAuthenticated, token]);

  useEffect(() => {
    if (isAuthenticated && (view === 'login' || view === 'register')) window.location.hash = '#/dashboard';
  }, [isAuthenticated, view]);

  const activeTrip = dashboardData.trips.find((trip) => trip.id === tripId);
  const activeTabLabel = tripDetailTabs.find((tab) => tab.id === tripTab)?.label ?? 'Áttekintés';

  const firstName = dashboardData.user?.firstName?.trim()
    ?? dashboardData.user?.fullName.trim().split(/\s+/).at(-1)
    ?? 'Utazó';
  const nameInitials = [dashboardData.user?.lastName, dashboardData.user?.firstName]
    .filter((part): part is string => Boolean(part?.trim()))
    .map((part) => part.trim()[0])
    .join('')
    .toUpperCase();
  const initials = nameInitials || dashboardData.user?.fullName.trim().split(/\s+/).map((part) => part[0]).join('').slice(0, 2).toUpperCase() || 'IT';

  useEffect(() => {
    const handleHashChange = () => {
      setRoute(window.location.hash);
      setMobileOpen(false);
      setProfileMenuOpen(false);
      if (readView(window.location.hash) !== 'generate') setGeneratorEntry(null);
    };
    window.addEventListener('hashchange', handleHashChange);
    return () => window.removeEventListener('hashchange', handleHashChange);
  }, []);

  useEffect(() => {
    document.documentElement.dataset.theme = darkMode ? 'dark' : 'light';
    localStorage.setItem('itinera:theme', darkMode ? 'dark' : 'light');
  }, [darkMode]);

  const title = useMemo(() => [...navigation,
    { view: 'trip-form' as View, label: 'Új utazás' },
    { view: 'trip-detail' as View, label: 'Utazás részletei' },
    { view: 'profile' as View, label: 'Profil és beállítások' },
  ].find((item) => item.view === view)?.label, [view]);

  if (view === 'forgot-password' || view === 'reset-password') {
    const resetToken = new URLSearchParams(routeQuery).get('token') ?? '';
    return <><MockupSprite /><AuthScreen key={route} initialMode={view} resetToken={resetToken} /></>;
  }

  if (!isAuthenticated) {
    if (view === 'login' || view === 'register') return <><MockupSprite /><AuthScreen initialMode={view} /></>;
    if (view === 'copy-shared') return <><MockupSprite /><AuthScreen initialMode="register" /></>;
    if (view === 'generate') return <><MockupSprite /><AuthRequired /></>;
    return <GuestLanding onAuth={(mode: 'login' | 'register', options: { prompt?: string } = {}) => {
      if (options.prompt) sessionStorage.setItem('itinera:prefill', options.prompt);
      window.location.hash = mode === 'register' ? '#/register' : '#/login';
    }} />;
  }

  if (view === 'login' || view === 'register') {
    return null;
  }

  return (
    <div className={`app${mobileOpen ? ' sidebar-open' : ''}`}>
      <MockupSprite />
      <aside className="sidebar" aria-label="Oldalsáv">
        <div className="sidebar__head">
          <a href="#/dashboard" className="brand brand--sidebar">
            <svg className="brand__mark" viewBox="0 0 32 32" aria-hidden="true"><rect width="32" height="32" rx="9" className="brand__mark-bg" /><path d="M9.5 22.5c0-4.2 13-2.8 13-8.2 0-3.6-4.6-4.6-6.5-4.8" className="brand__mark-route" /><circle cx="9.5" cy="22.5" r="2.4" className="brand__mark-dot" /><path d="M19 6.5a3 3 0 0 1 3 3c0 2.2-3 4.8-3 4.8s-3-2.6-3-4.8a3 3 0 0 1 3-3z" className="brand__mark-pin" /></svg>
            <span><span className="brand__name">Itinera</span><span className="brand__slogan">Your journey, thoughtfully planned.</span></span>
          </a>
          <button type="button" className="icon-btn sidebar__close" onClick={() => setMobileOpen(false)} aria-label="Menü bezárása"><Icon name="x" /></button>
        </div>
        <nav className="sidebar__nav" aria-label="Fő navigáció">
          {navigation.map((item) => <a key={item.view} href={`#/${item.view}`} className={`nav-link${navView === item.view ? ' is-active' : ''}`} aria-current={navView === item.view ? 'page' : undefined}><Icon name={item.icon} /><span>{item.label}</span>{item.view === 'trips' && dashboardData.trips.length > 0 && <span className="nav-link__badge">{dashboardData.trips.length}</span>}{item.tag && <span className="nav-link__tag">{item.tag}</span>}</a>)}
        </nav>
        <div className="sidebar__upcoming">
          <p className="sidebar__label">Közelgő utak</p>
          <ul className="mini-trips">
            {dashboardData.trips
              .filter((trip) => trip.status !== 'completed')
              .slice(0, 3)
              .map((trip) => (
                <li key={trip.id}>
                  <a className="mini-trip" href={`#/trips/${trip.id}/overview`}>
                    <span className="mini-trip__thumb" style={{ backgroundImage: `url("${destinationImageUrl(trip.imageRef ?? fallbackDestinationImage, 200)}")`, backgroundSize: 'cover', backgroundPosition: 'center' }} />
                    <span className="mini-trip__text"><span className="mini-trip__name">{trip.name}</span><span className="mini-trip__meta">{trip.status === 'ongoing' ? 'Most zajlik' : trip.startDate}</span></span>
                  </a>
                </li>
              ))}
          </ul>
        </div>
        <div className="sidebar__art" aria-hidden="true">
          <Doodle name="mountains" className="doodle sidebar__art-mountains" />
          <Doodle name="sun" className="doodle sidebar__art-sun" />
          <Doodle name="cloud" className="doodle sidebar__art-cloud" />
          <Doodle name="balloon" className="doodle sidebar__art-balloon" />
          <p className="sidebar__art-note">jó utat!</p>
        </div>
        <div className="sidebar__foot">
          <a href="#/profile" className={`nav-link${view === 'profile' ? ' is-active' : ''}`}><Icon name="sliders" /><span>Profil és beállítások</span></a>
          <button type="button" className="nav-link nav-link--button" onClick={signOut}><Icon name="logout" /><span>Kijelentkezés</span></button>
        </div>
      </aside>
      <button type="button" className="sidebar-backdrop" aria-label="Menü bezárása" onClick={() => setMobileOpen(false)} />
      <div className="main">
        <header className="topbar">
          <button type="button" className="icon-btn topbar__menu" onClick={() => setMobileOpen(true)} aria-label="Menü megnyitása"><Icon name="menu" /></button>
          <nav className="breadcrumb" aria-label="Útvonal">
            {view === 'trip-detail' || view === 'trip-form'
              ? <>
                <a href="#/trips">Utazásaim</a>
                <Icon name="arrow-right" className="icon icon--sm" />
                {activeTrip && (editing || view === 'trip-detail') && <>
                  <a href={`#/trips/${activeTrip.id}`}>{activeTrip.name}</a>
                  <Icon name="arrow-right" className="icon icon--sm" />
                </>}
                <strong className="breadcrumb__current">{view === 'trip-detail' ? activeTabLabel : editing ? 'Szerkesztés' : 'Új utazás'}</strong>
              </>
              : <strong className="breadcrumb__current">{title}</strong>}
          </nav>
          <div className="topbar__actions">
            <button type="button" className="btn btn--primary btn--sm topbar__new" onClick={() => window.location.hash = '#/trips/new'}><Icon name="plus" className="icon icon--sm" /><span>Új utazás</span></button>
            <button type="button" className="icon-btn has-tip" onClick={() => setDarkMode((current) => !current)} aria-label="Megjelenés váltása" data-tip="Megjelenés váltása"><Icon name={darkMode ? 'sun' : 'moon'} /></button>
            <div className="menu-wrap">
              <button type="button" className="profile-chip" onClick={() => setProfileMenuOpen((open) => !open)} aria-haspopup="true" aria-expanded={profileMenuOpen}><span className="avatar avatar--sm">{initials}</span><span className="profile-chip__name">{dashboardData.user?.fullName ?? 'Itinera'}</span><Icon name="chevron-down" className="icon icon--sm" /></button>
              {profileMenuOpen && <div className="dropdown" role="menu"><div className="dropdown__header"><strong>{dashboardData.user?.fullName ?? 'Itinera'}</strong><span>{dashboardData.user?.email ?? 'Nincs bejelentkezett felhasználó'}</span></div><a href="#/profile" className="dropdown__item" role="menuitem"><Icon name="user" />Profil és beállítások</a><a href="#/destinations" className="dropdown__item" role="menuitem"><Icon name="pin" />Úticélok</a><button type="button" className="dropdown__item" role="menuitem" onClick={signOut}><Icon name="logout" />Kijelentkezés</button></div>}
            </div>
          </div>
        </header>
        <main className="content" tabIndex={-1}>{view === 'copy-shared' ? <CopySharedTrip onCopied={openCopiedTrip} /> : view === 'generate'
          ? dashboardData.loading
            ? <section className="view"><EmptyState status="status" text="Az útitervgenerátor betöltése…" /></section>
            : <GeneratorPage user={dashboardData.user} destinations={dashboardData.destinations} entry={generatorEntry}
              prefill={sessionStorage.getItem('itinera:prefill') ?? ''} onSaved={openGeneratedTrip} />
          : <ViewContent view={view} destinationSlug={destinationSlug} onPlanDestination={openDestinationPlanner} onGenerate={openGenerator} onTripUpdated={(updated) => setDashboardData((current) => ({
              ...current, trips: current.trips.map((trip) => trip.id === updated.id
                ? { ...trip, totalSpent: updated.totalSpent, totalSpentHuf: updated.totalSpentHuf } : trip),
            }))} tripId={tripId} tripTab={tripTab} dashboardData={dashboardData} firstName={firstName} onUserUpdated={(user) => setDashboardData((current) => ({ ...current, user }))} onDestinationFavoriteUpdated={updateDestinationFavorite} onTripsUpdated={(trips) => setDashboardData((current) => ({ ...current, trips }))} />}</main>
      </div>
      <nav className="bottom-nav" aria-label="Mobil navigáció">
        {mobileNavigation.map((item) => (
          <a key={item.view} href={`#/${item.view}`}
            className={`bottom-nav__link${item.view === 'generate' ? ' bottom-nav__link--ai' : ''}${navView === item.view ? ' is-active' : ''}`}
            aria-current={navView === item.view ? 'page' : undefined}>
            <Icon name={item.icon} /><span>{item.label}</span>
          </a>
        ))}
      </nav>
    </div>
  );
}

function ViewContent({ view, destinationSlug, onPlanDestination, tripId, tripTab, dashboardData, firstName, onGenerate, onUserUpdated, onDestinationFavoriteUpdated, onTripsUpdated, onTripUpdated }: { view: View; destinationSlug: string | null; onPlanDestination: (prompt: string, slug: string) => void; tripId?: string; tripTab?: string; dashboardData: DashboardData; firstName: string; onGenerate: (prompt: string) => void; onUserUpdated: (user: User) => void; onDestinationFavoriteUpdated: (slug: string, favorite: boolean) => void; onTripsUpdated: (trips: Trip[]) => void; onTripUpdated: (trip: Trip) => void }) {
  if (view === 'dashboard') {
    const dashboard = <Dashboard data={dashboardData} firstName={firstName} onDestinationFavoriteUpdated={onDestinationFavoriteUpdated} />;
    if (dashboardData.loading || dashboardData.error || !dashboardData.user) return dashboard;
    return (
      <OverviewOnboarding
        key={dashboardData.user.id}
        userId={dashboardData.user.id}
        firstName={firstName}
        trips={dashboardData.trips}
        onGenerate={onGenerate}
      >
        {dashboard}
      </OverviewOnboarding>
    );
  }
  if (view === 'profile') return <ProfilePage user={dashboardData.user} onUserUpdated={onUserUpdated} />;
  if (view === 'destinations') return <DestinationsPage onPlanDestination={onPlanDestination} destinations={dashboardData.destinations} loading={dashboardData.loading} loadError={dashboardData.error} onDestinationFavoriteUpdated={onDestinationFavoriteUpdated} />;
  if (view === 'budget') return <BudgetPage trips={dashboardData.trips} requestedTrip={tripId} loading={dashboardData.loading} error={dashboardData.error} onTripUpdated={onTripUpdated} />;
  if (view === 'trips') return <TripsPage trips={dashboardData.trips} onTripsUpdated={onTripsUpdated} />;
  if (view === 'trip-form' && tripTab === 'edit' && tripId) return <EditTripPage key={tripId} tripId={tripId} destinations={dashboardData.destinations} onTripsUpdated={onTripsUpdated} />;
  if (view === 'trip-form') {
    if (destinationSlug && dashboardData.loading) {
      return <section className="view"><EmptyState status="status" text="Az úti cél betöltése…" /></section>;
    }
    const destination = dashboardData.destinations.find(({ slug }) => slug === destinationSlug);
    return <TripFormPage key={destinationSlug ?? 'new'} initialDestination={destination}
      destinations={dashboardData.destinations} onTripsUpdated={onTripsUpdated} />;
  }
  if (view === 'trip-detail') return <TripDetailPage key={tripId} tripId={tripId ?? ''} requestedTab={tripTab} homeCity={dashboardData.user?.homeCity} onTripUpdated={onTripUpdated} />;
  const item = navigation.find((entry) => entry.view === view);
  const label = item?.label ?? 'Profil és beállítások';
  return <section className="view"><header className="view-head"><div><p className="eyebrow">Itinera</p><h1 className="view-title">{label}</h1></div></header><EmptyState art={<Icon name={item?.icon ?? 'sliders'} />} title="Ez a nézet hamarosan elkészül"
    actions={<a className="btn btn--primary" href="#/dashboard">Vissza az áttekintéshez</a>} /></section>;
}
