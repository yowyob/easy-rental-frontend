// FILE: packages/shared-services/src/api/kernel-session.service.ts
import { defaultClient as client } from './api-client';
import type { ApiResponse } from './api-client';

/**
 * Session applicative Kernel (compte de service Rental), pilotée depuis la console admin.
 * Le backend ne renvoie jamais de jeton : seulement l'état et les dates d'expiration.
 */
export type KernelSessionStatus =
  | 'DISABLED'
  | 'UNCONFIGURED'
  | 'DISCONNECTED'
  | 'READY'
  | 'MFA_REQUIRED'
  | 'ERROR';

export type KernelSessionState = {
  status: KernelSessionStatus;
  contextId: string | null;
  accessExpiresAt: string | null;
  refreshExpiresAt: string | null;
  mfaPending: boolean;
  mfaPendingSince: string | null;
  lastError: string | null;
};

// Jackson est en SNAKE_CASE côté backend : on accepte les deux conventions.
// eslint-disable-next-line @typescript-eslint/no-explicit-any
const normalizeKernelSession = (raw: any): KernelSessionState => ({
  status: (raw?.status ?? 'DISCONNECTED') as KernelSessionStatus,
  contextId: raw?.context_id ?? raw?.contextId ?? null,
  accessExpiresAt: raw?.access_expires_at ?? raw?.accessExpiresAt ?? null,
  refreshExpiresAt: raw?.refresh_expires_at ?? raw?.refreshExpiresAt ?? null,
  mfaPending: Boolean(raw?.mfa_pending ?? raw?.mfaPending),
  mfaPendingSince: raw?.mfa_pending_since ?? raw?.mfaPendingSince ?? null,
  lastError: raw?.last_error ?? raw?.lastError ?? null,
});

const mapResponse = (res: ApiResponse<unknown>): ApiResponse<KernelSessionState> =>
  res.ok && res.data
    ? { ...res, data: normalizeKernelSession(res.data) }
    : (res as ApiResponse<KernelSessionState>);

export const kernelSessionService = {
  getState: async () => mapResponse(await client.get<unknown>('/api/admin/kernel/session')),
  requestMfa: async () => mapResponse(await client.post<unknown>('/api/admin/kernel/session/request-mfa', {})),
  confirmMfa: async (code: string) =>
    mapResponse(await client.post<unknown>('/api/admin/kernel/session/confirm-mfa', { code })),
};
