/* eslint-disable @typescript-eslint/no-explicit-any */
'use client';
import React from 'react';
import { ShieldAlert } from 'lucide-react';
import { getInsuranceAlert } from '@pwa-easy-rental/shared-services';

export interface InsuranceAlertBadgeProps {
  vehicle: any;
  /** `compact` : pastille pour la carte ; `banner` : bandeau pour la fiche. */
  variant?: 'compact' | 'banner';
  className?: string;
}

/**
 * Alerte d'assurance des consoles organisation et agence : expirée (rouge) ou expire dans 30 jours
 * au plus (orange). Purement informative : rien n'est bloqué. Rien n'est affiché sans date d'expiration.
 */
export const InsuranceAlertBadge = ({ vehicle, variant = 'compact', className = '' }: InsuranceAlertBadgeProps) => {
  const alert = getInsuranceAlert(vehicle);
  if (!alert) return null;
  const expired = alert.level === 'expired';
  const tone = expired
    ? 'bg-red-50 text-red-700 border-red-200 dark:bg-red-900/30 dark:text-red-300 dark:border-red-800'
    : 'bg-amber-50 text-amber-800 border-amber-200 dark:bg-amber-900/30 dark:text-amber-200 dark:border-amber-800';

  if (variant === 'banner') {
    return (
      <div role="status" className={`flex items-start gap-3 p-4 rounded-2xl border ${tone} ${className}`}>
        <ShieldAlert size={18} className="shrink-0 mt-0.5" aria-hidden="true" />
        <div>
          <p className="text-sm font-bold">{alert.label}</p>
          <p className="text-xs mt-0.5">
            {expired
              ? 'Le véhicule reste louable : renouvelez l\'assurance puis mettez à jour la date dans la fiche.'
              : 'Pensez à renouveler l\'assurance avant l\'échéance.'}
          </p>
        </div>
      </div>
    );
  }

  return (
    <p role="status" className={`flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border text-xs font-bold ${tone} ${className}`}>
      <ShieldAlert size={14} className="shrink-0" aria-hidden="true" />
      <span className="truncate" title={alert.label}>{expired ? 'Assurance expirée' : alert.label.replace(/ \(.*\)$/, '')}</span>
    </p>
  );
};
