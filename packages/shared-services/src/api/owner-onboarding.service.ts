// FILE: packages/shared-services/src/api/owner-onboarding.service.ts
import { defaultClient as client } from './api-client';
import type { ApiResponse } from './api-client';

/**
 * Inscription d'un propriétaire (agence ou freelance) dans Rental.
 * Contrat : easy-rental-backend/docs/superpowers/specs/2026-12-23-owner-onboarding-contract.md
 *
 * Le backend enchaîne les appels Kernel Yowyob ; le navigateur ne manipule que le JWT Rental.
 * Le JSON est en snake_case (convention Jackson du backend) : les types ci-dessous le reprennent tel quel.
 */

/** Type de propriétaire : ne choisit que le plan par défaut. */
export type OwnerKind = 'ORGANIZATION' | 'FREELANCE';

/** Étape suivante de l'inscription, dans l'ordre : PHONE → BUSINESS_PROFILE → ORGANIZATION → MFA → DONE. */
export type OwnerOnboardingStep =
  | 'PHONE'
  | 'BUSINESS_PROFILE'
  | 'ORGANIZATION'
  | 'MFA'
  | 'PENDING_APPROVAL'
  | 'DONE';

/** Ordre des étapes affichées par l'assistant (PENDING_APPROVAL et DONE sont des états, pas des étapes). */
export const OWNER_ONBOARDING_STEPS: readonly OwnerOnboardingStep[] = [
  'PHONE',
  'BUSINESS_PROFILE',
  'ORGANIZATION',
  'MFA',
] as const;

export type OwnerOnboardingOrganization = {
  id: string;
  name: string;
  status: string | null;
  governance_status: string | null;
};

export type OwnerOnboardingStatus = {
  kind: OwnerKind;
  next_step: OwnerOnboardingStep;
  phone_verified: boolean;
  business_actor: boolean;
  /** Champs du profil professionnel encore à compléter (ex. "NIU", "RCCM", "ADRESSE"). */
  profile_missing: string[];
  mfa_enabled: boolean;
  /** Un code SMS déjà envoyé est encore valable (reprise après rechargement). */
  phone_code_pending: boolean;
  /** Un code MFA déjà envoyé est encore valable. */
  mfa_code_pending: boolean;
  organization: OwnerOnboardingOrganization | null;
  /** Date limite (ISO 8601) pour compléter le profil professionnel. */
  profile_deadline: string | null;
  portal_url: string | null;
};

export type OwnerSignupPayload = {
  first_name: string;
  last_name: string;
  email: string;
  password: string;
  kind: OwnerKind;
};

export type OwnerSignupResponse = {
  /** Identifiant Yowyob, ex. "prenom.nom". */
  username: string;
  yowyob_email: string;
  status: 'EMAIL_VERIFICATION_REQUIRED' | string;
};

export type OwnerCodeRequestResponse = {
  expires_in_seconds: number;
};

export type OwnerBusinessProfilePayload = {
  trade_name: string;
  niu?: string;
  rccm?: string;
  business_address?: string;
};

export type OwnerOrganizationResultKind = 'CREATED' | 'PENDING_APPROVAL' | 'PORTAL_REQUIRED';

export type OwnerOrganizationResponse = {
  result: OwnerOrganizationResultKind;
  organization: OwnerOnboardingOrganization | null;
  portal_url: string | null;
};

/** Résultat uniforme : en cas d'échec, `error` porte le `message` de l'ErrorResponse du backend. */
export type OwnerOnboardingResult<T> =
  | { ok: true; status: number; data: T }
  | { ok: false; status: number; error: string };

/** URL du portail Yowyob par défaut (le `portal_url` renvoyé par le backend prime). */
export const DEFAULT_YOWYOB_PORTAL_URL =
  process.env.NEXT_PUBLIC_YOWYOB_PORTAL_URL || 'https://dev.yowyob.com';

export const resolveYowyobPortalUrl = (fromBackend?: string | null): string =>
  (fromBackend && fromBackend.trim()) || DEFAULT_YOWYOB_PORTAL_URL;

/** Règle du Kernel : ≥ 10 caractères, majuscule, minuscule, chiffre, symbole. */
export const OWNER_PASSWORD_RULES: { id: string; label: string; test: (value: string) => boolean }[] = [
  { id: 'length', label: 'Au moins 10 caractères', test: (v) => v.length >= 10 },
  { id: 'upper', label: 'Une lettre majuscule', test: (v) => /[A-Z]/.test(v) },
  { id: 'lower', label: 'Une lettre minuscule', test: (v) => /[a-z]/.test(v) },
  { id: 'digit', label: 'Un chiffre', test: (v) => /[0-9]/.test(v) },
  { id: 'symbol', label: 'Un symbole (ex. ! ? @ # -)', test: (v) => /[^A-Za-z0-9\s]/.test(v) },
];

export const isOwnerPasswordValid = (value: string): boolean =>
  OWNER_PASSWORD_RULES.every((rule) => rule.test(value));

const STEPS: OwnerOnboardingStep[] = ['PHONE', 'BUSINESS_PROFILE', 'ORGANIZATION', 'MFA', 'PENDING_APPROVAL', 'DONE'];

// eslint-disable-next-line @typescript-eslint/no-explicit-any
const normalizeOrganization = (raw: any): OwnerOnboardingOrganization | null => {
  if (!raw || typeof raw !== 'object') return null;
  return {
    id: String(raw.id ?? ''),
    name: String(raw.name ?? ''),
    status: raw.status ?? null,
    governance_status: raw.governance_status ?? null,
  };
};

// eslint-disable-next-line @typescript-eslint/no-explicit-any
const normalizeStatus = (raw: any): OwnerOnboardingStatus | null => {
  if (!raw || typeof raw !== 'object') return null;
  const step = String(raw.next_step ?? '').toUpperCase() as OwnerOnboardingStep;
  if (!STEPS.includes(step)) return null;
  return {
    kind: raw.kind === 'FREELANCE' ? 'FREELANCE' : 'ORGANIZATION',
    next_step: step,
    phone_verified: Boolean(raw.phone_verified),
    business_actor: Boolean(raw.business_actor),
    profile_missing: Array.isArray(raw.profile_missing) ? raw.profile_missing.map(String) : [],
    mfa_enabled: Boolean(raw.mfa_enabled),
    phone_code_pending: Boolean(raw.phone_code_pending),
    mfa_code_pending: Boolean(raw.mfa_code_pending),
    organization: normalizeOrganization(raw.organization),
    profile_deadline: raw.profile_deadline ?? null,
    portal_url: raw.portal_url ?? null,
  };
};

const errorMessage = (res: ApiResponse<unknown>): string => {
  const message = (res.data as { message?: unknown } | null)?.message;
  if (typeof message === 'string' && message.trim()) {
    return message;
  }
  if (res.status === 0) return 'Erreur réseau : serveur injoignable.';
  if (res.status === 429) return 'Trop de demandes : réessayez dans une minute.';
  if (res.status === 401) return 'Session expirée : reconnectez-vous.';
  return 'Une erreur est survenue. Réessayez.';
};

const toResult = <T>(
  res: ApiResponse<unknown>,
  normalize: (raw: unknown) => T | null,
): OwnerOnboardingResult<T> => {
  if (!res.ok) {
    return { ok: false, status: res.status, error: errorMessage(res) };
  }
  const data = normalize(res.data);
  if (data === null) {
    return { ok: false, status: res.status, error: 'Réponse inattendue du serveur.' };
  }
  return { ok: true, status: res.status, data };
};

// eslint-disable-next-line @typescript-eslint/no-explicit-any
const normalizeCodeRequest = (raw: any): OwnerCodeRequestResponse => ({
  expires_in_seconds: Number(raw?.expires_in_seconds) || 300,
});

const statusResult = async (request: Promise<ApiResponse<unknown>>) =>
  toResult(await request, normalizeStatus);

export const ownerOnboardingService = {
  /** Inscription publique d'un propriétaire : crée le compte Yowyob (vérification email requise). */
  signupOwner: async (payload: OwnerSignupPayload) =>
    toResult<OwnerSignupResponse>(
      await client.post<unknown>('/auth/owner/signup', payload),
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      (raw: any) =>
        raw && typeof raw.username === 'string'
          ? {
              username: raw.username,
              yowyob_email: String(raw.yowyob_email ?? ''),
              status: String(raw.status ?? 'EMAIL_VERIFICATION_REQUIRED'),
            }
          : null,
    ),

  /** État de l'inscription du propriétaire connecté. */
  getStatus: () => statusResult(client.get<unknown>('/api/owner-onboarding/status')),

  /** Envoie un code SMS au numéro donné (format international, ex. +2376XXXXXXXX). */
  requestPhoneCode: async (phone: string) =>
    toResult(await client.post<unknown>('/api/owner-onboarding/phone/request', { phone }), normalizeCodeRequest),

  confirmPhoneCode: (code: string) =>
    statusResult(client.post<unknown>('/api/owner-onboarding/phone/confirm', { code })),

  saveBusinessProfile: (payload: OwnerBusinessProfilePayload) =>
    statusResult(client.post<unknown>('/api/owner-onboarding/business-profile', payload)),

  /** `password` : à fournir seulement si le backend a répondu 428 (entrée dans l'espace Yowyob). */
  /** `city` : ville du siège, recopiée dans la fiche de l'organisation et dans le siège. */
  createOrganization: async (name: string, password?: string, city?: string) =>
    toResult<OwnerOrganizationResponse>(
      await client.post<unknown>('/api/owner-onboarding/organization', {
        name,
        ...(password ? { password } : {}),
        ...(city ? { city } : {}),
      }),
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      (raw: any) => {
        const result = String(raw?.result ?? '').toUpperCase();
        if (result !== 'CREATED' && result !== 'PENDING_APPROVAL' && result !== 'PORTAL_REQUIRED') {
          return null;
        }
        return {
          result,
          organization: normalizeOrganization(raw.organization),
          portal_url: raw.portal_url ?? null,
        };
      },
    ),

  /** Envoie un code de double authentification par email. */
  requestMfaCode: async () =>
    toResult(await client.post<unknown>('/api/owner-onboarding/mfa/request', {}), normalizeCodeRequest),

  confirmMfaCode: (code: string) =>
    statusResult(client.post<unknown>('/api/owner-onboarding/mfa/confirm', { code })),
};
