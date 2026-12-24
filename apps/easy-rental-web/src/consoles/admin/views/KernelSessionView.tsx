'use client';
import React, { useCallback, useEffect, useState } from 'react';
import { CheckCircle2, KeyRound, Loader2, Mail, RefreshCw, ShieldAlert, ShieldCheck } from 'lucide-react';
import { kernelSessionService } from '@pwa-easy-rental/shared-services';
import type { KernelSessionState, KernelSessionStatus } from '@pwa-easy-rental/shared-services';

const STATUS_LABELS: Record<KernelSessionStatus, string> = {
  READY: 'Connecté',
  MFA_REQUIRED: 'Code requis',
  ERROR: 'Erreur',
  DISCONNECTED: 'Non connecté',
  UNCONFIGURED: 'Non configuré',
  DISABLED: 'Désactivé',
};

const STATUS_HELP: Record<KernelSessionStatus, string> = {
  READY: 'Le backend est connecté au Kernel. Il renouvelle le jeton tout seul.',
  MFA_REQUIRED: 'Le Kernel demande un code. Envoyez un code par email, puis saisissez-le ci-dessous.',
  ERROR: 'La connexion au Kernel a échoué. Réessayez ou envoyez un nouveau code.',
  DISCONNECTED: 'Aucune session Kernel pour le moment.',
  UNCONFIGURED: 'Les identifiants admin du Kernel ne sont pas configurés sur le serveur.',
  DISABLED: 'L’intégration Kernel est désactivée sur le serveur.',
};

function statusBadgeClasses(status: KernelSessionStatus): string {
  if (status === 'READY') {
    return 'bg-green-50 text-green-700 border-green-200 dark:bg-green-950/30 dark:text-green-400 dark:border-green-900/40';
  }
  if (status === 'MFA_REQUIRED') {
    return 'bg-orange-50 text-[#F76513] border-orange-200 dark:bg-orange-950/30 dark:text-orange-400 dark:border-orange-900/40';
  }
  if (status === 'ERROR') {
    return 'bg-red-50 text-red-700 border-red-200 dark:bg-red-950/30 dark:text-red-400 dark:border-red-900/40';
  }
  return 'bg-slate-50 text-slate-600 border-slate-200 dark:bg-slate-900/40 dark:text-slate-400 dark:border-slate-800';
}

function formatDateTime(value: string | null): string {
  if (!value) return '—';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return '—';
  return date.toLocaleString('fr-FR', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

/** Retire le préfixe technique (ex. « KERNEL_MFA_REJECTED: ») du message backend. */
function readError(data: unknown, fallback: string): string {
  const raw = (data as { message?: unknown } | null)?.message;
  if (typeof raw !== 'string' || !raw.trim()) return fallback;
  return raw.replace(/^[A-Z_]+:\s*/, '');
}

export const KernelSessionView = () => {
  const [state, setState] = useState<KernelSessionState | null>(null);
  const [loading, setLoading] = useState(true);
  const [sending, setSending] = useState(false);
  const [confirming, setConfirming] = useState(false);
  const [code, setCode] = useState('');
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');

  const load = useCallback(async () => {
    setLoading(true);
    setError('');
    const res = await kernelSessionService.getState();
    if (res.ok && res.data) {
      setState(res.data);
    } else {
      setError(readError(res.data, 'Impossible de charger l’état de la connexion Kernel.'));
    }
    setLoading(false);
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const handleRequestCode = async () => {
    setSending(true);
    setError('');
    setNotice('');
    const res = await kernelSessionService.requestMfa();
    if (res.ok && res.data) {
      setState(res.data);
      setNotice(
        res.data.status === 'READY'
          ? 'Connexion établie sans code.'
          : 'Code envoyé par email au détenteur du compte de service Kernel.'
      );
    } else {
      setError(readError(res.data, 'Impossible d’envoyer le code.'));
    }
    setSending(false);
  };

  const handleConfirm = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!code.trim()) {
      setError('Saisissez le code reçu par email.');
      return;
    }
    setConfirming(true);
    setError('');
    setNotice('');
    const res = await kernelSessionService.confirmMfa(code.trim());
    if (res.ok && res.data) {
      setState(res.data);
      setCode('');
      setNotice('Code validé. Le backend est connecté au Kernel.');
    } else {
      setError(readError(res.data, 'Code refusé.'));
    }
    setConfirming(false);
  };

  const status: KernelSessionStatus = state?.status ?? 'DISCONNECTED';
  const canRequest = status !== 'DISABLED' && status !== 'UNCONFIGURED';
  const showCodeForm = Boolean(state?.mfaPending);

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between gap-4">
        <p className="text-[11px] font-black italic uppercase tracking-widest text-slate-400">
          Session du backend auprès du Kernel (compte de service Rental)
        </p>
        <button
          type="button"
          onClick={load}
          disabled={loading}
          className="flex items-center gap-2 px-4 py-2.5 bg-white dark:bg-[#1a1d2d] border border-slate-200 dark:border-slate-800 rounded-xl text-xs font-bold text-[#0528d6] hover:bg-blue-50 dark:hover:bg-blue-950/20 transition-all disabled:opacity-50"
        >
          <RefreshCw size={14} className={loading ? 'animate-spin' : ''} /> Actualiser
        </button>
      </div>

      {loading && !state && (
        <div className="h-48 flex items-center justify-center">
          <Loader2 className="animate-spin text-[#0528d6] size-8" />
        </div>
      )}

      {state && (
        <div className="bg-white dark:bg-[#1a1d2d] border border-slate-200 dark:border-slate-800 rounded-2xl p-6 space-y-6">
          <div className="flex flex-col md:flex-row md:items-center gap-4">
            <div className="p-3 rounded-xl bg-blue-50 dark:bg-blue-500/10 text-[#0528d6] self-start">
              {status === 'READY' ? <ShieldCheck size={24} /> : <ShieldAlert size={24} />}
            </div>
            <div className="flex-1 space-y-1">
              <div className="flex items-center gap-3">
                <span className="text-lg font-black italic text-slate-900 dark:text-white">Connexion Kernel</span>
                <span className={`px-2.5 py-1 rounded-lg border text-[10px] font-black uppercase tracking-widest ${statusBadgeClasses(status)}`}>
                  {STATUS_LABELS[status]}
                </span>
              </div>
              <p className="text-sm text-slate-500 dark:text-slate-400">{STATUS_HELP[status]}</p>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <InfoTile label="Jeton valide jusqu’au" value={formatDateTime(state.accessExpiresAt)} />
            <InfoTile label="Session valide jusqu’au" value={formatDateTime(state.refreshExpiresAt)} />
            <InfoTile label="Code envoyé le" value={formatDateTime(state.mfaPendingSince)} />
          </div>

          {state.lastError && status !== 'READY' && (
            <p className="text-xs font-bold text-slate-500 dark:text-slate-400 bg-slate-50 dark:bg-[#0f1323] p-3 rounded-xl border border-slate-200 dark:border-slate-800">
              Dernière erreur : {state.lastError}
            </p>
          )}

          <div className="flex flex-col lg:flex-row gap-4 lg:items-end">
            <button
              type="button"
              onClick={handleRequestCode}
              disabled={!canRequest || sending}
              className="flex items-center justify-center gap-2 px-5 py-3 bg-[#0528d6] text-white rounded-xl text-xs font-bold hover:bg-[#0420b0] transition-all disabled:opacity-50"
            >
              {sending ? <Loader2 size={14} className="animate-spin" /> : <Mail size={14} />}
              Envoyer un code par email
            </button>

            {showCodeForm && (
              <form onSubmit={handleConfirm} className="flex flex-col sm:flex-row gap-3 sm:items-end flex-1">
                <div className="flex flex-col gap-1.5 flex-1 max-w-xs">
                  <label htmlFor="kernel-mfa-code" className="text-[10px] font-black uppercase tracking-widest text-slate-400 italic">
                    Code reçu par email
                  </label>
                  <input
                    id="kernel-mfa-code"
                    type="text"
                    inputMode="numeric"
                    autoComplete="one-time-code"
                    value={code}
                    onChange={(e) => setCode(e.target.value)}
                    placeholder="123456"
                    className="px-3 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#0f1323] text-sm font-medium tracking-widest text-slate-700 dark:text-slate-200 focus:outline-none focus:ring-2 focus:ring-[#0528d6]/30"
                  />
                </div>
                <button
                  type="submit"
                  disabled={confirming || !code.trim()}
                  className="flex items-center justify-center gap-2 px-5 py-3 bg-[#F76513] text-white rounded-xl text-xs font-bold hover:bg-[#e0560a] transition-all disabled:opacity-50"
                >
                  {confirming ? <Loader2 size={14} className="animate-spin" /> : <KeyRound size={14} />}
                  Valider le code
                </button>
              </form>
            )}
          </div>

          <p className="text-[11px] text-slate-400 italic">
            Chaque envoi déclenche un email au détenteur du compte de service Kernel. Le backend n’en envoie jamais tout seul :
            une fois le code validé, la session est gardée et renouvelée automatiquement.
          </p>
        </div>
      )}

      {notice && (
        <p className="flex items-center gap-2 text-xs font-bold text-green-700 dark:text-green-400 bg-green-50 dark:bg-green-950/30 p-3 rounded-xl border border-green-100 dark:border-green-900/30">
          <CheckCircle2 size={14} /> {notice}
        </p>
      )}
      {error && (
        <p className="text-xs font-bold text-red-500 bg-red-50 dark:bg-red-950/30 p-3 rounded-xl border border-red-100 dark:border-red-900/30">
          {error}
        </p>
      )}
    </div>
  );
};

function InfoTile({ label, value }: { label: string; value: string }) {
  return (
    <div className="p-4 rounded-xl bg-slate-50 dark:bg-[#0f1323] border border-slate-200 dark:border-slate-800">
      <div className="text-[10px] font-black italic uppercase tracking-widest text-slate-400">{label}</div>
      <div className="text-sm font-black italic text-slate-900 dark:text-white mt-1">{value}</div>
    </div>
  );
}
