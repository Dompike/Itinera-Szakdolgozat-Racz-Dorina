import { useEffect, useRef, useState } from 'react';
import L, { type LatLngTuple } from 'leaflet';
import 'leaflet/dist/leaflet.css';
import type { MapLeg, MapPoint } from '../api/tripMap.ts';
import { Icon } from '../components/Graphics.tsx';

type Marker = { id: string; coordinate: MapPoint; number: number; label: string };

const toLatLng = ([longitude, latitude]: MapPoint): LatLngTuple => [latitude, longitude];
const tileUrl = import.meta.env.VITE_MAP_TILE_URL || 'https://tile.openstreetmap.org/{z}/{x}/{y}.png';
const tileAttribution = import.meta.env.VITE_MAP_TILE_ATTRIBUTION ||
  '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>';

export default function TripMiniMap({ points, center, legs, routingAttribution, selectedId, onSelect }: {
  points: Marker[];
  center: MapPoint | null;
  legs: MapLeg[];
  routingAttribution: string;
  selectedId?: string;
  onSelect: (id?: string) => void;
}) {
  const container = useRef<HTMLDivElement>(null);
  const [tileError, setTileError] = useState(false);
  const map = useRef<L.Map>(null);
  const markers = useRef(new Map<string, L.Marker>());
  const frame = useRef<() => void>(() => {});
  // A pontok és vonalak csak a napi adatok betöltésekor cserélődnek.
  const initial = useRef({ points, center, legs, routingAttribution, onSelect });

  useEffect(() => {
    const element = container.current;
    if (!element) return;
    const { points, center, legs, routingAttribution, onSelect } = initial.current;
    const instance = L.map(element, { scrollWheelZoom: false, zoomControl: false });
    map.current = instance;
    instance.attributionControl.setPrefix(false);
    instance.attributionControl.addAttribution('<a href="https://www.openstreetmap.org/fixthemap">Térképhiba</a>');
    const zoom = L.control.zoom({ zoomInTitle: 'Nagyítás', zoomOutTitle: 'Kicsinyítés' }).addTo(instance);
    zoom.getContainer()?.setAttribute('aria-label', 'Térkép nagyítása');
    const tiles = L.tileLayer(tileUrl, { maxZoom: 19, attribution: tileAttribution });
    tiles.on('tileerror', () => setTileError(true)).addTo(instance);

    const bounds = L.latLngBounds(points.map((point) => toLatLng(point.coordinate)));
    if (legs.some((leg) => leg.status === 'found')) {
      const link = routingAttribution === 'OSRM · FOSSGIS' ? 'https://routing.openstreetmap.de/about.html' : 'https://project-osrm.org/';
      instance.attributionControl.addAttribution(`Útvonal: <a href="${link}">${routingAttribution}</a>`);
    }
    for (const leg of legs) {
      if (leg.status !== 'found') continue;
      const path = leg.line.map(toLatLng);
      bounds.extend(L.latLngBounds(path));
      L.polyline(path, { className: 'trip-map__route-outline', weight: 8, interactive: false }).addTo(instance);
      L.polyline(path, { className: 'trip-map__route-line', weight: 5, interactive: false }).addTo(instance);
    }

    frame.current = () => {
      if (bounds.isValid()) instance.fitBounds(bounds, { padding: [32, 32], maxZoom: 16, animate: false });
      else if (center) instance.setView(toLatLng(center), 12, { animate: false });
    };
    frame.current();

    const grouped = new Map<string, Marker[]>();
    for (const point of points) {
      const key = point.coordinate.join(',');
      const group = grouped.get(key) ?? [];
      group.push(point);
      grouped.set(key, group);
    }

    const currentMarkers = markers.current;
    for (const group of grouped.values()) {
      const first = group[0]!;
      const badge = document.createElement('span');
      badge.textContent = group.length > 1 ? `${first.number}+` : String(first.number);
      const title = group.map(({ number, label }) => `${number}. ${label}`).join(' · ');
      const popup = document.createElement('span');
      popup.textContent = title;
      const marker = L.marker(toLatLng(first.coordinate), {
        title,
        icon: L.divIcon({ className: 'trip-map__pin', html: badge, iconSize: [34, 34] }),
      }).addTo(instance).bindPopup(popup);
      marker.getElement()?.setAttribute('aria-label', title);
      marker.on('click', () => onSelect(first.id));
      for (const point of group) currentMarkers.set(point.id, marker);
    }

    const observer = new ResizeObserver(() => instance.invalidateSize({ pan: false }));
    observer.observe(element);
    return () => {
      observer.disconnect();
      instance.remove();
      currentMarkers.clear();
      map.current = null;
    };
  }, []);

  useEffect(() => {
    const marker = selectedId ? markers.current.get(selectedId) : undefined;
    for (const item of markers.current.values()) item.getElement()?.classList.toggle('is-selected', item === marker);
    if (marker) {
      map.current?.panInside(marker.getLatLng(), { padding: [42, 42], animate: false });
      marker.openPopup();
    } else {
      map.current?.closePopup();
    }
  }, [selectedId]);

  return <>
    <div className="map-canvas trip-map__canvas" ref={container} role="region" aria-label="Mozgatható, nagyítható térkép" />
    <div className="trip-map__controls">
      <button className="btn btn--ghost btn--sm" type="button" onClick={() => { onSelect(undefined); frame.current(); }}>
        <Icon name="map" className="icon icon--sm" /> Teljes nézet
      </button>
      {legs.some((leg) => leg.status === 'found') && <span className="trip-map__legend">Gyalogos útvonal</span>}
    </div>
    {tileError && <p className="trip-map__notice" role="status">Az alaptérkép egyes részei nem töltődtek be.</p>}
  </>;
}
