/**
 * Aides de position pour le formulaire et la fiche agence.
 *
 * TODO(géocodage) : convertir l'adresse saisie en coordonnées quand le fournisseur sera choisi
 * (Nominatim, Google, Mapbox…). En attendant, la carte se centre sur les grandes villes
 * camerounaises connues ci-dessous ; la position exacte se place à la main.
 */

/** Coordonnées approximatives des centres-villes (recentrage de la carte uniquement). */
const CAMEROON_CITIES: Record<string, [number, number]> = {
  douala: [4.0511, 9.7679],
  yaounde: [3.848, 11.5021],
  bafoussam: [5.4778, 10.4176],
  bamenda: [5.9597, 10.146],
  garoua: [9.3017, 13.3921],
  maroua: [10.591, 14.3159],
  ngaoundere: [7.327, 13.5847],
  bertoua: [4.5774, 13.6846],
  ebolowa: [2.9, 11.15],
  buea: [4.1527, 9.241],
  limbe: [4.0167, 9.2],
  kribi: [2.9395, 9.91],
  kumba: [4.6363, 9.4469],
  nkongsamba: [4.9547, 9.9404],
  edea: [3.8, 10.1333],
  dschang: [5.4444, 10.0531],
  foumban: [5.7266, 10.9001],
  mbalmayo: [3.5167, 11.5],
  sangmelima: [2.9333, 11.9833],
  bafang: [5.15, 10.1833],
  mbouda: [5.6264, 10.2541],
  loum: [4.7182, 9.7351],
  tiko: [4.075, 9.36],
  bangangte: [5.1417, 10.5236],
};

const normalizeCity = (city: string) =>
  city
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .replace(/[^a-z]/g, '');

/** Centre de la ville saisie si elle est connue, sinon null (la carte reste sur Douala). */
export function cityCenter(city: unknown): [number, number] | null {
  if (typeof city !== 'string' || !city.trim()) return null;
  return CAMEROON_CITIES[normalizeCity(city)] ?? null;
}

/** Coordonnées valides (nombres finis, bornes terrestres) ou null. */
export function toGeoPoint(latitude: unknown, longitude: unknown): { latitude: number; longitude: number } | null {
  if (latitude == null || longitude == null || latitude === '' || longitude === '') return null;
  const lat = Number(latitude);
  const lng = Number(longitude);
  if (!Number.isFinite(lat) || !Number.isFinite(lng)) return null;
  if (Math.abs(lat) > 90 || Math.abs(lng) > 180) return null;
  return { latitude: lat, longitude: lng };
}

export const googleMapsUrl = (p: { latitude: number; longitude: number }) =>
  `https://www.google.com/maps?q=${p.latitude},${p.longitude}`;

/** Message clair selon l'échec de la géolocalisation du navigateur. */
export function geolocationErrorMessage(code: number | 'unsupported' | 'insecure'): string {
  switch (code) {
    case 'unsupported':
      return "Votre navigateur ne permet pas la géolocalisation. Placez l'épingle sur la carte.";
    case 'insecure':
      return "La géolocalisation n'est disponible que sur une connexion sécurisée (https). Placez l'épingle sur la carte.";
    case 1:
      return "Accès à votre position refusé. Autorisez la localisation pour ce site dans votre navigateur, ou placez l'épingle sur la carte.";
    case 2:
      return "Position indisponible (GPS ou réseau). Réessayez ou placez l'épingle sur la carte.";
    case 3:
      return "La recherche de votre position a pris trop de temps. Réessayez ou placez l'épingle sur la carte.";
    default:
      return "Impossible d'obtenir votre position. Placez l'épingle sur la carte.";
  }
}
