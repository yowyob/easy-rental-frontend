// FILE: packages/shared-services/src/api/rental-authorization.service.ts
import { defaultClient as client } from './api-client';
import type { ApiResponse } from './api-client';

/**
 * Accord donné par une entreprise à Rental sur son compte Yowyob (« application grant » du Kernel).
 * Plan : easy-rental-backend/docs/superpowers/specs/2026-12-24-application-grants-plan.md
 *
 * Le backend appelle le Kernel avec la session du propriétaire ; le navigateur ne manipule que le JWT Rental.
 * `{id}` est l'id local Rental de l'organisation. JSON en snake_case (convention Jackson du backend).
 */

/** null = jamais autorisé. */
export type RentalAuthorizationStatus = 'GRANTED' | 'REVOKED' | null;

export type RentalAuthorization = {
  status: RentalAuthorizationStatus;
  /** Date ISO 8601 du dernier accord. */
  granted_at: string | null;
  /** Droits accordés (ex. "resources:write"). */
  permissions: string[];
  /** Droits dont Rental a besoin pour fonctionner. */
  required_permissions: string[];
  /** false : l'organisation n'est pas reliée à une entreprise Yowyob, rien à autoriser. */
  kernel_linked: boolean;
};

/** Droits demandés par défaut, dans l'ordre d'affichage. */
export const RENTAL_AUTHORIZATION_PERMISSIONS: readonly string[] = [
  'resources:write',
  'organizations:read',
  'organizations:write',
  'third-parties:read',
  'third-parties:write',
] as const;

/** Résultat uniforme : en cas d'échec, `error` porte le `message` de l'ErrorResponse du backend. */
export type RentalAuthorizationResult =
  | { ok: true; status: number; data: RentalAuthorization }
  | { ok: false; status: number; error: string };

const toStringList = (value: unknown): string[] =>
  Array.isArray(value) ? value.map(String).filter((s) => s.trim() !== '') : [];

// eslint-disable-next-line @typescript-eslint/no-explicit-any
const normalize = (raw: any): RentalAuthorization | null => {
  if (!raw || typeof raw !== 'object') return null;
  const status = String(raw.status ?? '').toUpperCase();
  const required = toStringList(raw.required_permissions);
  return {
    status: status === 'GRANTED' || status === 'REVOKED' ? status : null,
    granted_at: typeof raw.granted_at === 'string' && raw.granted_at ? raw.granted_at : null,
    permissions: toStringList(raw.permissions),
    required_permissions: required.length > 0 ? required : [...RENTAL_AUTHORIZATION_PERMISSIONS],
    kernel_linked: Boolean(raw.kernel_linked),
  };
};

const errorMessage = (res: ApiResponse<unknown>): string => {
  const message = (res.data as { message?: unknown } | null)?.message;
  if (typeof message === 'string' && message.trim()) {
    return message;
  }
  if (res.status === 0) return 'Erreur réseau : serveur injoignable.';
  if (res.status === 401) return 'Session expirée : reconnectez-vous.';
  if (res.status === 409) return 'Votre organisation n’est pas encore reliée à une entreprise Yowyob.';
  return 'Une erreur est survenue. Réessayez.';
};

const toResult = (res: ApiResponse<unknown>): RentalAuthorizationResult => {
  if (!res.ok) {
    return { ok: false, status: res.status, error: errorMessage(res) };
  }
  const data = normalize(res.data);
  if (data === null) {
    return { ok: false, status: res.status, error: 'Réponse inattendue du serveur.' };
  }
  return { ok: true, status: res.status, data };
};

const path = (organizationId: string) =>
  `/api/organizations/${encodeURIComponent(organizationId)}/rental-authorization`;

/**
 * Réseau lent : le proxy peut couper la requête (pas de réponse, 5xx) alors que le backend a
 * terminé l'opération auprès du Kernel. On relit alors l'état : s'il est celui attendu, c'est
 * une réussite.
 */
const reconcile = async (
  organizationId: string,
  result: RentalAuthorizationResult,
  expected: 'GRANTED' | 'REVOKED',
): Promise<RentalAuthorizationResult> => {
  if (result.ok || (result.status !== 0 && result.status < 500)) return result;
  const current = toResult(await client.get<unknown>(path(organizationId)));
  return current.ok && current.data.status === expected ? current : result;
};

export const rentalAuthorizationService = {
  /** État de l'accord (vérifié auprès du Kernel par le backend quand c'est possible). */
  get: async (organizationId: string) => toResult(await client.get<unknown>(path(organizationId))),

  /** Autorise Rental ; sans `permissions`, le backend demande les droits par défaut. */
  grant: async (organizationId: string, permissions?: string[]) =>
    reconcile(
      organizationId,
      toResult(await client.put<unknown>(path(organizationId), permissions ? { permissions } : {})),
      'GRANTED',
    ),

  /** Retire l'accès de Rental (statut REVOKED). */
  revoke: async (organizationId: string) =>
    reconcile(organizationId, toResult(await client.delete<unknown>(path(organizationId))), 'REVOKED'),
};
