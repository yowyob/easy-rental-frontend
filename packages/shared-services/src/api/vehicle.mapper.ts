/* eslint-disable @typescript-eslint/no-explicit-any */
import { normalizePricing, normalizeScheduleList } from './driver.mapper';
import { canonicalMediaStoragePath, resolveMediaDisplayUrl } from './media.mapper';
import { dedupeById } from '../utils/dedupe';

function nestedRecord(value: unknown): Record<string, unknown> {
  return value && typeof value === 'object' ? (value as Record<string, unknown>) : {};
}

/**
 * Équipements saisis dans le formulaire véhicule, tous montrés au client (fiche, réservations).
 * Les anciennes cases jamais affichées au client (ceinture, couchette, eau, housses, entrée audio)
 * ont été retirées ; le siège enfant est conservé et présenté au client comme option disponible.
 */
export const VEHICLE_EQUIPMENT: ReadonlyArray<{ key: string; label: string; labelEn: string }> = [
  { key: 'air_condition', label: 'Climatisation', labelEn: 'Air conditioning' },
  { key: 'gps', label: 'GPS', labelEn: 'GPS' },
  { key: 'bluetooth', label: 'Bluetooth', labelEn: 'Bluetooth' },
  { key: 'usb_input', label: 'Prise USB', labelEn: 'USB port' },
  { key: 'luggage', label: 'Coffre à bagages', labelEn: 'Luggage space' },
  { key: 'onboard_computer', label: 'Ordinateur de bord', labelEn: 'On-board computer' },
  { key: 'child_seat', label: 'Siège enfant', labelEn: 'Child seat' },
];

export const DEFAULT_VEHICLE_FUNCTIONALITIES: Record<string, boolean> = {
  air_condition: true,
  gps: true,
  bluetooth: true,
  usb_input: false,
  luggage: true,
  onboard_computer: true,
  child_seat: false,
};

/** Bornes alignées sur le catalogue client (`catalog.filters.ts`) et la validation serveur. */
export const VEHICLE_MAX_PRICE_PER_DAY = 5_000_000;
export const VEHICLE_MAX_PRICE_PER_HOUR = 500_000;
export const VEHICLE_MIN_PRODUCTION_YEAR = 1950;

/** Années proposées dans le formulaire (de l'an prochain à 1950, la plus récente en tête). */
export function vehicleProductionYears(now: Date = new Date()): number[] {
  const years: number[] = [];
  for (let y = now.getFullYear() + 1; y >= VEHICLE_MIN_PRODUCTION_YEAR; y -= 1) years.push(y);
  return years;
}

function pickEquipment(value: unknown): Record<string, boolean> {
  const source = nestedRecord(value);
  const result: Record<string, boolean> = {};
  for (const { key } of VEHICLE_EQUIPMENT) {
    result[key] = key in source ? Boolean(source[key]) : DEFAULT_VEHICLE_FUNCTIONALITIES[key];
  }
  return result;
}

function toYearInput(value: unknown): string {
  if (!value) return '';
  const match = /^(\d{4})/.exec(String(value));
  return match ? match[1] : '';
}

function toDateInput(value: unknown): string {
  if (!value) return '';
  if (typeof value === 'string') return value.split('T')[0];
  return '';
}

/**
 * État initial du formulaire véhicule (création ou modification).
 * Pas de statut (géré dans « Tarifs & statut »), pas de description (jamais affichée).
 * Les prix ne servent qu'à la création ; `yearProduction` est une année (« 2019 ») ou ''.
 */
export function buildVehicleFormInitialData(
  vehicle: Record<string, unknown> | null | undefined,
  options: { defaultAgencyId?: string } = {}
): Record<string, unknown> {
  if (!vehicle) {
    return {
      brand: '',
      model: '',
      licencePlate: '',
      vinNumber: '',
      kilometrage: '',
      places: 5,
      color: '',
      transmission: 'MANUAL',
      agencyId: options.defaultAgencyId ?? '',
      categoryId: '',
      yearProduction: '',
      pricePerDay: '',
      pricePerHour: '',
      engineDetails: { type: '', horsepower: '', capacity: '' },
      insuranceDetails: { provider: '', policy_number: '', expiry: '' },
      fuelEfficiency: { city: '', highway: '' },
      functionalities: { ...DEFAULT_VEHICLE_FUNCTIONALITIES },
      images: [],
    };
  }

  const normalized = normalizeVehicle(vehicle) as Record<string, unknown>;
  const engine = (normalized.engineDetails ?? {}) as Record<string, unknown>;
  const fuel = (normalized.fuelEfficiency ?? {}) as Record<string, unknown>;
  const insurance = (normalized.insuranceDetails ?? {}) as Record<string, unknown>;
  const functionalities = pickEquipment(normalized.functionalities);

  return {
    id: normalized.id,
    brand: normalized.brand ?? '',
    model: normalized.model ?? '',
    licencePlate: normalized.licencePlate ?? '',
    vinNumber: normalized.vinNumber ?? '',
    kilometrage: normalized.kilometrage ?? '',
    places: normalized.places ?? 5,
    color: normalized.color ?? '',
    transmission: normalized.transmission ?? 'MANUAL',
    agencyId: normalized.agencyId ?? '',
    categoryId: normalized.categoryId ?? '',
    yearProduction: toYearInput(normalized.yearProduction),
    engineDetails: {
      type: engine.type ?? '',
      horsepower: engine.horsepower || '',
      capacity: engine.capacity || '',
    },
    fuelEfficiency: {
      city: fuel.city ?? '',
      highway: fuel.highway ?? '',
    },
    insuranceDetails: {
      provider: insurance.provider ?? '',
      policy_number: insurance.policy_number ?? insurance.policyNumber ?? '',
      expiry: toDateInput(insurance.expiry),
    },
    functionalities,
    images: Array.isArray(normalized.images) ? normalized.images : [],
  };
}

function trimmedOrNull(value: unknown): string | null {
  const text = value == null ? '' : String(value).trim();
  return text.length > 0 ? text : null;
}

function numberOrNull(value: unknown): number | null {
  if (value === null || value === undefined || String(value).trim() === '') return null;
  const n = Number(String(value).replace(/\s/g, '').replace(',', '.'));
  return Number.isFinite(n) ? n : null;
}

/** Contrôles du formulaire véhicule, alignés sur `VehicleRequestValidator` côté serveur. */
export function validateVehicleForm(
  data: Record<string, any>,
  options: { creating: boolean; requireAgency?: boolean }
): string | null {
  if (options.requireAgency && !data.agencyId) return 'Sélectionnez l\'agence du véhicule.';
  if (!data.categoryId) return 'Sélectionnez la catégorie du véhicule.';
  if (!trimmedOrNull(data.brand)) return 'Indiquez la marque du véhicule.';
  if (!trimmedOrNull(data.model)) return 'Indiquez le modèle du véhicule.';
  if (!trimmedOrNull(data.licencePlate)) return 'Indiquez l\'immatriculation du véhicule.';
  const places = numberOrNull(data.places);
  if (places !== null && (places < 1 || places > 99)) return 'Le nombre de places doit être compris entre 1 et 99.';
  const km = numberOrNull(data.kilometrage);
  if (km !== null && km < 0) return 'Le kilométrage ne peut pas être négatif.';
  if (options.creating) {
    const day = numberOrNull(data.pricePerDay);
    if (day === null) return 'Indiquez le prix par jour. Sans prix, le véhicule n\'apparaît pas au catalogue.';
    if (day <= 0 || day > VEHICLE_MAX_PRICE_PER_DAY) {
      return 'Le prix par jour doit être supérieur à 0 et ne pas dépasser 5 000 000 FCFA.';
    }
    const hour = numberOrNull(data.pricePerHour);
    if (hour !== null && (hour <= 0 || hour > VEHICLE_MAX_PRICE_PER_HOUR)) {
      return 'Le prix par heure (facultatif) doit être supérieur à 0 et ne pas dépasser 500 000 FCFA.';
    }
  }
  return null;
}

/**
 * Convertit l'état du formulaire en données prêtes à envoyer (nombres, null pour les champs vides).
 * Plus aucune valeur inventée : année et expiration d'assurance vides → null, VIN vide → null
 * (le backend envoie alors l'immatriculation au Kernel).
 */
export function buildVehicleSubmitData(
  data: Record<string, any>,
  options: { creating: boolean }
): Record<string, unknown> {
  const year = toYearInput(data.yearProduction);
  const expiry = toDateInput(data.insuranceDetails?.expiry);
  const submit: Record<string, unknown> = {
    agencyId: data.agencyId,
    categoryId: data.categoryId,
    brand: trimmedOrNull(data.brand),
    model: trimmedOrNull(data.model),
    licencePlate: trimmedOrNull(data.licencePlate)?.toUpperCase() ?? null,
    vinNumber: trimmedOrNull(data.vinNumber)?.toUpperCase() ?? null,
    color: trimmedOrNull(data.color),
    transmission: data.transmission || 'MANUAL',
    places: numberOrNull(data.places) ?? 5,
    kilometrage: numberOrNull(data.kilometrage) ?? 0,
    yearProduction: year ? `${year}-01-01T00:00:00` : null,
    functionalities: pickEquipment(data.functionalities),
    engineDetails: {
      type: trimmedOrNull(data.engineDetails?.type),
      horsepower: numberOrNull(data.engineDetails?.horsepower),
      capacity: numberOrNull(data.engineDetails?.capacity),
    },
    fuelEfficiency: {
      city: trimmedOrNull(data.fuelEfficiency?.city),
      highway: trimmedOrNull(data.fuelEfficiency?.highway),
    },
    insuranceDetails: {
      provider: trimmedOrNull(data.insuranceDetails?.provider),
      policy_number: trimmedOrNull(data.insuranceDetails?.policy_number),
      expiry: expiry ? `${expiry}T00:00:00.000Z` : null,
    },
    images: Array.isArray(data.images) ? data.images : [],
  };
  if (options.creating) {
    submit.pricePerDay = numberOrNull(data.pricePerDay);
    submit.pricePerHour = numberOrNull(data.pricePerHour);
  }
  return submit;
}

export type InsuranceAlert = {
  level: 'expired' | 'expiring';
  /** Jours restants (négatif si expirée). */
  days: number;
  expiry: Date;
  label: string;
};

export const INSURANCE_ALERT_DAYS = 30;

/**
 * Alerte d'assurance pour les consoles (ne bloque rien) : expirée, ou expire dans 30 jours au plus.
 * Renvoie null si la date est absente, invalide ou lointaine.
 */
export function getInsuranceAlert(vehicle: any, now: Date = new Date()): InsuranceAlert | null {
  const raw = vehicle?.insuranceDetails?.expiry ?? vehicle?.insurance_details?.expiry;
  if (!raw) return null;
  const expiry = new Date(String(raw));
  if (Number.isNaN(expiry.getTime())) return null;
  const dayMs = 86_400_000;
  const startOfDay = (d: Date) => Date.UTC(d.getFullYear(), d.getMonth(), d.getDate());
  const expiryDay = Date.UTC(expiry.getUTCFullYear(), expiry.getUTCMonth(), expiry.getUTCDate());
  const days = Math.round((expiryDay - startOfDay(now)) / dayMs);
  const dateLabel = expiry.toLocaleDateString('fr-FR', { timeZone: 'UTC' });
  if (days < 0) {
    return { level: 'expired', days, expiry, label: `Assurance expirée depuis le ${dateLabel}` };
  }
  if (days <= INSURANCE_ALERT_DAYS) {
    const when = days === 0 ? 'aujourd\'hui' : days === 1 ? 'demain' : `dans ${days} jours`;
    return { level: 'expiring', days, expiry, label: `Assurance : expire ${when} (${dateLabel})` };
  }
  return null;
}

/** Maps UI camelCase vehicle payload to API snake_case (Jackson backend). */
export function toApiVehiclePayload(data: Record<string, unknown>): Record<string, unknown> {
  const engine = (data.engineDetails ?? data.engine_details ?? {}) as Record<string, unknown>;
  const fuel = (data.fuelEfficiency ?? data.fuel_efficiency ?? {}) as Record<string, unknown>;
  const insurance = (data.insuranceDetails ?? data.insurance_details ?? {}) as Record<string, unknown>;

  return {
    agency_id: data.agencyId ?? data.agency_id,
    category_id: data.categoryId ?? data.category_id,
    licence_plate: data.licencePlate ?? data.licence_plate,
    vin_number: data.vinNumber ?? data.vin_number,
    brand: data.brand,
    model: data.model,
    year_production: data.yearProduction ?? data.year_production,
    places: data.places,
    kilometrage: data.kilometrage,
    color: data.color,
    transmission: data.transmission,
    functionalities: data.functionalities,
    engine_details: {
      type: engine.type,
      horsepower: engine.horsepower,
      capacity: engine.capacity,
    },
    fuel_efficiency: {
      city: fuel.city,
      highway: fuel.highway,
    },
    insurance_details: {
      provider: insurance.provider,
      policy_number: insurance.policy_number ?? insurance.policyNumber,
      expiry: insurance.expiry,
    },
    images: Array.isArray(data.images)
        ? data.images.map((img) => canonicalMediaStoragePath(String(img)))
        : [],
    // Lus par le backend uniquement à la création (prix/jour obligatoire, prix/heure facultatif).
    ...(data.pricePerDay !== undefined ? { price_per_day: data.pricePerDay } : {}),
    ...(data.pricePerHour !== undefined ? { price_per_hour: data.pricePerHour } : {}),
  };
}

export function normalizeVehicle(raw: Record<string, unknown> | null | undefined): any | null {
  if (!raw) return null;

  const engine = (raw.engine_details ?? raw.engineDetails ?? {}) as Record<string, unknown>;
  const fuel = (raw.fuel_efficiency ?? raw.fuelEfficiency ?? {}) as Record<string, unknown>;
  const insurance = (raw.insurance_details ?? raw.insuranceDetails ?? {}) as Record<string, unknown>;
  const pricing = normalizePricing((raw.pricing ?? null) as Record<string, unknown> | null);

  return {
    id: raw.id,
    agencyId: raw.agencyId ?? raw.agency_id,
    categoryId: raw.categoryId ?? raw.category_id,
    licencePlate: raw.licencePlate ?? raw.licence_plate,
    vinNumber: raw.vinNumber ?? raw.vin_number,
    brand: raw.brand,
    model: raw.model,
    yearProduction: raw.yearProduction ?? raw.year_production,
    places: raw.places,
    kilometrage: raw.kilometrage,
    statut: raw.statut,
    color: raw.color,
    transmission: raw.transmission,
    functionalities: raw.functionalities,
    engineDetails: {
      type: engine.type,
      horsepower: engine.horsepower,
      capacity: engine.capacity,
    },
    fuelEfficiency: {
      city: fuel.city,
      highway: fuel.highway,
    },
    insuranceDetails: {
      provider: insurance.provider,
      policy_number: insurance.policy_number ?? insurance.policyNumber,
      expiry: insurance.expiry,
    },
    description: raw.description ?? [],
    images: Array.isArray(raw.images)
        ? raw.images
            .map((img) => resolveMediaDisplayUrl(canonicalMediaStoragePath(String(img))))
            .filter((url) => url && url.length > 0)
        : [],
    pricing,
  };
}

export function normalizeVehicleList(raw: unknown): any[] {
  if (!Array.isArray(raw)) return [];
  const list = raw.map((item) => normalizeVehicle(item as Record<string, unknown>)).filter(Boolean);
  return dedupeById(list);
}

function normalizeReviewItem(raw: Record<string, unknown>): Record<string, unknown> {
  return {
    id: raw.id,
    authorName: raw.authorName ?? raw.author_name,
    rating: raw.rating,
    comment: raw.comment,
    createdAt: raw.createdAt ?? raw.created_at,
  };
}

/** Normalise la réponse GET /api/vehicles/{id}/details (snake_case → camelCase UI). */
export function normalizeVehicleDetails(raw: Record<string, unknown> | null | undefined): any | null {
  if (!raw) return null;
  const vehicle = normalizeVehicle((raw.vehicle ?? raw) as Record<string, unknown>);
  const pricing = normalizePricing(
    (raw.pricing ?? vehicle?.pricing ?? null) as Record<string, unknown> | null
  );
  const reviews = Array.isArray(raw.reviews)
    ? raw.reviews.map((item) => normalizeReviewItem(item as Record<string, unknown>))
    : [];
  return {
    vehicle,
    pricing,
    schedule: normalizeScheduleList(raw.schedule),
    rating: raw.rating ?? null,
    reviews,
    isDriverBookingRequired: raw.isDriverBookingRequired ?? raw.is_driver_booking_required ?? false,
  };
}

export function extractApiErrorMessage(data: unknown, fallback = 'Opération impossible'): string {
  if (!data || typeof data !== 'object') return fallback;
  const obj = data as Record<string, unknown>;
  const message = obj.message ?? obj.error;
  return typeof message === 'string' && message.length > 0 ? message : fallback;
}
