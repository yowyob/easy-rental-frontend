'use client';

import { useEffect, useMemo, useRef } from 'react';
import type { Map as LeafletMap } from 'leaflet';
import 'leaflet/dist/leaflet.css';
import { DEFAULT_MAP_CENTER, OSM_ATTRIBUTION, OSM_TILE_URL, createPinIcon } from './pinIcon';

export interface MapMarker {
  id: string;
  latitude: number;
  longitude: number;
  label?: string;
}

export interface MapViewProps {
  markers: MapMarker[];
  center?: [number, number];
  zoom?: number;
  className?: string;
  /** Nom accessible de la carte (lecteurs d'écran). */
  ariaLabel?: string;
}

/**
 * Leaflet map component for agency and vehicle locations.
 * Leaflet is loaded dynamically — it requires `window` and breaks SSR if imported at module scope.
 */
export function MapView({
  markers,
  center,
  zoom = 12,
  className = 'h-64 w-full rounded-lg',
  ariaLabel = 'Carte',
}: MapViewProps) {
  const mapRef = useRef<HTMLDivElement>(null);
  const mapInstance = useRef<LeafletMap | null>(null);

  // Les appelants passent souvent un tableau recréé à chaque rendu : on ne recrée la carte
  // que si le contenu change réellement.
  const markersKey = JSON.stringify(markers.map((m) => [m.id, m.latitude, m.longitude, m.label ?? '']));
  const stableMarkers = useMemo(() => markers, [markersKey]); // eslint-disable-line react-hooks/exhaustive-deps
  const centerLat = center?.[0];
  const centerLng = center?.[1];

  useEffect(() => {
    if (!mapRef.current || mapInstance.current) return;

    let cancelled = false;
    let resizeObserver: ResizeObserver | null = null;

    void import('leaflet').then(({ default: L }) => {
      if (cancelled || !mapRef.current || mapInstance.current) return;

      const defaultCenter: [number, number] =
        centerLat != null && centerLng != null ? [centerLat, centerLng] : DEFAULT_MAP_CENTER;
      const map = L.map(mapRef.current).setView(defaultCenter, zoom);

      L.tileLayer(OSM_TILE_URL, { attribution: OSM_ATTRIBUTION }).addTo(map);

      const icon = createPinIcon(L);
      stableMarkers.forEach((marker) => {
        L.marker([marker.latitude, marker.longitude], { icon, title: marker.label ?? marker.id })
          .addTo(map)
          .bindPopup(marker.label ?? marker.id);
      });

      // Carte affichée dans une modale animée : recalcule la taille quand le conteneur change.
      if (typeof ResizeObserver !== 'undefined') {
        resizeObserver = new ResizeObserver(() => map.invalidateSize());
        resizeObserver.observe(mapRef.current);
      }

      mapInstance.current = map;
    });

    return () => {
      cancelled = true;
      resizeObserver?.disconnect();
      mapInstance.current?.remove();
      mapInstance.current = null;
    };
  }, [stableMarkers, centerLat, centerLng, zoom]);

  return (
    <div
      ref={mapRef}
      className={className}
      role="region"
      aria-label={ariaLabel}
      // Contient les z-index internes de Leaflet (400 à 1000) pour qu'ils ne passent pas devant les modales.
      style={{ isolation: 'isolate' }}
    />
  );
}

export { MapView as default };
