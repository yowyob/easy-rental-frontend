'use client';

import { useEffect, useRef, useState } from 'react';
import type { Map as LeafletMap, Marker as LeafletMarker } from 'leaflet';
import 'leaflet/dist/leaflet.css';
import { DEFAULT_MAP_CENTER, OSM_ATTRIBUTION, OSM_TILE_URL, createPinIcon } from './pinIcon';

export interface GeoPoint {
  latitude: number;
  longitude: number;
}

export interface LocationPickerProps {
  /** Position choisie, ou null si aucune. */
  value: GeoPoint | null;
  /** Appelé quand l'utilisateur clique sur la carte ou déplace l'épingle. */
  onChange: (value: GeoPoint) => void;
  /** Centre utilisé quand aucune position n'est choisie (Douala par défaut). */
  fallbackCenter?: [number, number] | null;
  /** Zoom sans position choisie. */
  zoom?: number;
  /** Zoom appliqué quand la carte se recentre sur une position choisie. */
  pinZoom?: number;
  className?: string;
  /** Nom accessible de la carte. */
  ariaLabel?: string;
  /** Centre courant de la carte, à chaque fin de déplacement (utile pour un bouton « épingle au centre »). */
  onViewChange?: (center: GeoPoint) => void;
}

/** 6 décimales ≈ 10 cm : largement suffisant et évite d'envoyer du bruit flottant. */
const round6 = (n: number) => Math.round(n * 1e6) / 1e6;

/**
 * Carte de sélection d'une position : clic = place l'épingle, épingle déplaçable.
 * Leaflet est chargé dynamiquement dans un effet (il touche `window`) : rien ne s'exécute au rendu serveur.
 */
export function LocationPicker({
  value,
  onChange,
  fallbackCenter,
  zoom = 12,
  pinZoom = 16,
  className = 'h-64 w-full rounded-lg',
  ariaLabel = 'Carte : cliquez pour placer la position',
  onViewChange,
}: LocationPickerProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const mapRef = useRef<LeafletMap | null>(null);
  const markerRef = useRef<LeafletMarker | null>(null);
  const leafletRef = useRef<typeof import('leaflet') | null>(null);
  const [ready, setReady] = useState(false);

  // Dernières valeurs des props, lues par les gestionnaires Leaflet créés une seule fois.
  const latest = useRef({ value, onChange, onViewChange, fallbackCenter, zoom });
  latest.current = { value, onChange, onViewChange, fallbackCenter, zoom };

  // Création de la carte (une seule fois).
  useEffect(() => {
    let cancelled = false;
    let resizeObserver: ResizeObserver | null = null;

    void import('leaflet').then(({ default: L }) => {
      if (cancelled || !containerRef.current || mapRef.current) return;
      const { value: v, fallbackCenter: fc, zoom: z } = latest.current;
      const start: [number, number] = v ? [v.latitude, v.longitude] : fc ?? DEFAULT_MAP_CENTER;

      const map = L.map(containerRef.current).setView(start, v ? pinZoom : z);
      L.tileLayer(OSM_TILE_URL, { attribution: OSM_ATTRIBUTION }).addTo(map);

      map.on('click', (e) => {
        latest.current.onChange({ latitude: round6(e.latlng.lat), longitude: round6(e.latlng.lng) });
      });
      map.on('moveend', () => {
        const c = map.getCenter();
        latest.current.onViewChange?.({ latitude: round6(c.lat), longitude: round6(c.lng) });
      });

      if (typeof ResizeObserver !== 'undefined') {
        resizeObserver = new ResizeObserver(() => map.invalidateSize());
        resizeObserver.observe(containerRef.current);
      }

      leafletRef.current = L;
      mapRef.current = map;
      const c = map.getCenter();
      latest.current.onViewChange?.({ latitude: round6(c.lat), longitude: round6(c.lng) });
      setReady(true);
    });

    return () => {
      cancelled = true;
      resizeObserver?.disconnect();
      mapRef.current?.remove();
      mapRef.current = null;
      markerRef.current = null;
      setReady(false);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Synchronise l'épingle avec `value` (clic, glisser, géolocalisation, retrait).
  const lat = value?.latitude;
  const lng = value?.longitude;
  useEffect(() => {
    const map = mapRef.current;
    const L = leafletRef.current;
    if (!ready || !map || !L) return;

    if (lat == null || lng == null) {
      markerRef.current?.remove();
      markerRef.current = null;
      return;
    }

    const point: [number, number] = [lat, lng];
    if (markerRef.current) {
      markerRef.current.setLatLng(point);
    } else {
      const marker = L.marker(point, {
        icon: createPinIcon(L),
        draggable: true,
        autoPan: true,
        title: "Position de l'agence (faites glisser pour ajuster)",
      }).addTo(map);
      marker.on('dragend', () => {
        const p = marker.getLatLng();
        latest.current.onChange({ latitude: round6(p.lat), longitude: round6(p.lng) });
      });
      markerRef.current = marker;
    }

    // Position venue d'ailleurs (géolocalisation…) hors de la vue : on s'y rend.
    if (!map.getBounds().contains(point)) {
      map.setView(point, Math.max(map.getZoom(), pinZoom));
    }
  }, [ready, lat, lng, pinZoom]);

  // Sans épingle, suit le centre de repli (ex. ville saisie).
  const fcLat = fallbackCenter?.[0];
  const fcLng = fallbackCenter?.[1];
  useEffect(() => {
    const map = mapRef.current;
    if (!ready || !map || latest.current.value) return;
    map.setView(fcLat != null && fcLng != null ? [fcLat, fcLng] : DEFAULT_MAP_CENTER, latest.current.zoom);
  }, [ready, fcLat, fcLng]);

  return (
    <div
      ref={containerRef}
      className={className}
      role="application"
      aria-label={ariaLabel}
      // Contient les z-index internes de Leaflet (400 à 1000) pour qu'ils ne passent pas devant les modales.
      style={{ isolation: 'isolate' }}
    />
  );
}

export default LocationPicker;
