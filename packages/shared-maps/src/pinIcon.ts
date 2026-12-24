import type * as Leaflet from 'leaflet';

/** Centre par défaut des cartes : Douala. */
export const DEFAULT_MAP_CENTER: [number, number] = [4.0511, 9.7679];

/** Tuiles OpenStreetMap utilisées par toutes les cartes du projet. */
export const OSM_TILE_URL = 'https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png';
export const OSM_ATTRIBUTION = '&copy; OpenStreetMap contributors';

const PIN_SVG =
  '<svg xmlns="http://www.w3.org/2000/svg" width="32" height="42" viewBox="0 0 32 42" aria-hidden="true">' +
  '<path d="M16 1C7.7 1 1 7.6 1 15.8 1 27 16 41 16 41s15-14 15-25.2C31 7.6 24.3 1 16 1z" ' +
  'fill="#0528d6" stroke="#ffffff" stroke-width="2"/>' +
  '<circle cx="16" cy="15.5" r="5.5" fill="#ffffff"/></svg>';

/**
 * Épingle en SVG intégré. L'icône par défaut de Leaflet repose sur des images que le bundler
 * renomme (hash), ce qui casse sa détection de chemin : on évite donc toute ressource externe.
 */
export function createPinIcon(L: typeof Leaflet): Leaflet.DivIcon {
  return L.divIcon({
    html: PIN_SVG,
    className: 'er-map-pin',
    iconSize: [32, 42],
    iconAnchor: [16, 41],
    popupAnchor: [0, -36],
  });
}
