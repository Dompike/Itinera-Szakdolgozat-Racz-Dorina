import type { IconName } from '../components/Graphics.tsx';

export const tripDetailTabs: { id: string; label: string; short?: string; icon: IconName }[] = [
  { id: 'overview', label: 'Áttekintés', icon: 'compass' },
  { id: 'itinerary', label: 'Napi útiterv', short: 'Útiterv', icon: 'calendar' },
  { id: 'logistics', label: 'Szállás és közlekedés', icon: 'bed' },
  { id: 'documents', label: 'Foglalások és dokumentumok', short: 'Foglalások', icon: 'ticket' },
  { id: 'budget', label: 'Költségvetés', icon: 'wallet' },
  { id: 'map', label: 'Térkép', icon: 'map' },
  { id: 'packing', label: 'Csomaglista', icon: 'checklist' },
];
