'use client';
import React, { useEffect, useState } from 'react';
import { AlertTriangle, Handshake, Loader2 } from 'lucide-react';
import { rentalAuthorizationService } from '@pwa-easy-rental/shared-services';
import type { RentalAuthorization } from '@pwa-easy-rental/shared-services';
import { fr } from '../locales/fr';

type Props = {
  /** Id local Rental de l'organisation (orgData.id, issu de /api/org/auth/me). */
  organizationId: string | null | undefined;
  /** Ouvre « Paramètres de l'organisation ». */
  onOpenSettings: () => void;
  texts?: typeof fr.rentalAuthorization;
};

/**
 * Bandeau du tableau de bord : Rental n'est pas (ou plus) autorisé sur l'entreprise Yowyob.
 * Affiché seulement si kernel_linked=true et status != GRANTED ; rien si l'appel échoue.
 */
export const RentalAuthorizationBanner = ({ organizationId, onOpenSettings, texts = fr.rentalAuthorization }: Props) => {
  const [data, setData] = useState<RentalAuthorization | null>(null);
  const [granting, setGranting] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    if (!organizationId) return undefined;
    let cancelled = false;
    rentalAuthorizationService
      .get(String(organizationId))
      .then((res) => {
        if (!cancelled && res.ok) setData(res.data);
      })
      .catch(() => {
        // Pas d'erreur visible sur le tableau de bord.
      });
    return () => {
      cancelled = true;
    };
  }, [organizationId]);

  if (!organizationId || !data || !data.kernel_linked || data.status === 'GRANTED') return null;

  const revoked = data.status === 'REVOKED';

  const grant = async () => {
    setGranting(true);
    setError('');
    const res = await rentalAuthorizationService.grant(String(organizationId), data.required_permissions);
    setGranting(false);
    if (res.ok) {
      setData(res.data);
      return;
    }
    setError(res.error);
  };

  return (
    <section
      aria-label={texts.cardTitle}
      className={`mb-6 flex flex-col md:flex-row md:items-center gap-4 rounded-2xl border p-4 ${
        revoked
          ? 'border-red-200 bg-red-50 text-red-900 dark:border-red-900/50 dark:bg-red-950/30 dark:text-red-100'
          : 'border-blue-200 bg-blue-50 text-slate-900 dark:border-blue-900/50 dark:bg-blue-950/30 dark:text-blue-50'
      }`}
    >
      <div className="flex items-start gap-3 flex-1">
        {revoked ? (
          <AlertTriangle className="mt-0.5 shrink-0" size={20} aria-hidden="true" />
        ) : (
          <Handshake className="mt-0.5 shrink-0 text-[#0528d6] dark:text-blue-400" size={20} aria-hidden="true" />
        )}
        <div className="space-y-1">
          <p className="text-xs font-black uppercase tracking-widest italic">
            {revoked ? texts.statusRevoked : texts.stepTitle}
          </p>
          <p className="text-sm font-medium" role={revoked ? 'alert' : undefined}>
            {revoked ? texts.bannerRevoked : texts.bannerNever}
          </p>
          <div aria-live="assertive">
            {error && <p role="alert" className="text-sm font-bold text-red-600 dark:text-red-400">{error}</p>}
          </div>
        </div>
      </div>
      <div className="flex flex-wrap items-center gap-4 shrink-0">
        <button
          type="button"
          onClick={onOpenSettings}
          className="text-xs font-bold underline-offset-2 hover:underline rounded outline-none focus-visible:ring-2 focus-visible:ring-[#0528d6]"
        >
          {texts.viewDetails}
        </button>
        <button
          type="button"
          onClick={grant}
          disabled={granting}
          aria-busy={granting || undefined}
          className="inline-flex items-center justify-center gap-2 px-5 py-2.5 bg-[#0528d6] text-white rounded-2xl font-black text-sm shadow-xl shadow-blue-600/20 hover:bg-blue-700 disabled:opacity-60 focus:outline-none focus-visible:ring-4 focus-visible:ring-blue-300 transition-all"
        >
          {granting ? <Loader2 size={16} className="animate-spin" aria-hidden="true" /> : <Handshake size={16} aria-hidden="true" />}
          {granting ? texts.granting : texts.grant}
        </button>
      </div>
    </section>
  );
};
