'use client';
import React, { useId, useState } from 'react';
import { User, Mail, Lock, ArrowRight, Loader2, Building2, UserRound, CheckCircle2, Circle, MailCheck } from 'lucide-react';
import {
  ownerOnboardingService,
  OWNER_PASSWORD_RULES,
  isOwnerPasswordValid,
} from '@pwa-easy-rental/shared-services';
import type { OwnerKind, OwnerSignupResponse } from '@pwa-easy-rental/shared-services';
import { AuthInput } from './AuthInput';

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

const KIND_OPTIONS: { value: OwnerKind; title: string; hint: string; icon: React.ReactNode }[] = [
  {
    value: 'ORGANIZATION',
    title: 'Agence / société',
    hint: 'Plusieurs agences, du personnel, une flotte.',
    icon: <Building2 size={20} aria-hidden="true" />,
  },
  {
    value: 'FREELANCE',
    title: 'Freelance',
    hint: 'Vous louez vos propres véhicules, seul.',
    icon: <UserRound size={20} aria-hidden="true" />,
  },
];

interface OwnerSignupFormProps {
  /** Type proposé par défaut (la page freelance passe FREELANCE). */
  initialKind?: OwnerKind;
  /** Retour à l'écran de connexion (bouton affiché après l'inscription). */
  onBackToLogin: () => void;
}

/**
 * Inscription d'un propriétaire (agence ou freelance) : crée le compte Yowyob via
 * POST /auth/owner/signup, puis affiche l'écran « Vérifiez votre email ».
 */
export const OwnerSignupForm = ({ initialKind = 'ORGANIZATION', onBackToLogin }: OwnerSignupFormProps) => {
  const [kind, setKind] = useState<OwnerKind>(initialKind);
  const [form, setForm] = useState({ first_name: '', last_name: '', email: '', password: '' });
  const [submitted, setSubmitted] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [account, setAccount] = useState<OwnerSignupResponse | null>(null);
  const passwordHelpId = useId();
  const kindLabelId = useId();

  const passwordOk = isOwnerPasswordValid(form.password);
  const emailOk = EMAIL_REGEX.test(form.email.trim());
  const namesOk = form.first_name.trim() !== '' && form.last_name.trim() !== '';

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitted(true);
    setError('');
    if (!namesOk) {
      setError('Renseignez votre prénom et votre nom.');
      return;
    }
    if (!emailOk) {
      setError('Adresse email invalide.');
      return;
    }
    if (!passwordOk) {
      setError('Le mot de passe ne respecte pas toutes les règles ci-dessous.');
      return;
    }
    setLoading(true);
    const res = await ownerOnboardingService.signupOwner({
      first_name: form.first_name.trim(),
      last_name: form.last_name.trim(),
      email: form.email.trim(),
      password: form.password,
      kind,
    });
    setLoading(false);
    if (res.ok) {
      setAccount(res.data);
      return;
    }
    setError(res.error);
  };

  if (account) {
    return (
      <div className="space-y-6 animate-in fade-in" aria-live="polite">
        <div className="size-14 rounded-2xl bg-emerald-50 dark:bg-emerald-900/20 text-emerald-600 flex items-center justify-center">
          <MailCheck size={28} aria-hidden="true" />
        </div>
        <div>
          <h3 className="text-2xl font-bold text-slate-900 dark:text-white tracking-tight">Vérifiez votre email</h3>
          <p className="text-sm text-slate-600 dark:text-slate-300 mt-2 leading-relaxed">
            Votre compte Yowyob a été créé. Cliquez sur le lien reçu à <strong>{form.email.trim()}</strong>{' '}
            (pensez à regarder dans les spams), puis revenez vous connecter.
          </p>
        </div>
        <div className="p-4 rounded-2xl bg-blue-50 dark:bg-blue-900/20 border-2 border-blue-100 dark:border-blue-900/30">
          <p className="text-xs font-bold uppercase tracking-widest text-[#0528d6]">Votre identifiant Yowyob</p>
          <p className="text-xl font-black text-slate-900 dark:text-white mt-1 break-all">{account.username}</p>
          {account.yowyob_email && (
            <p className="text-xs text-slate-600 dark:text-slate-300 mt-1 break-all">
              Adresse Yowyob : {account.yowyob_email}
            </p>
          )}
        </div>
        <p className="text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
          Pour vous connecter, utilisez cet identifiant <strong>{account.username}</strong> ou votre email, avec le
          mot de passe choisi. Vous finaliserez ensuite votre inscription : téléphone, profil professionnel,
          organisation et double authentification.
        </p>
        <button
          type="button"
          onClick={onBackToLogin}
          className="w-full py-4 bg-[#0528d6] text-white rounded-xl font-bold text-sm shadow-xl shadow-blue-600/20 hover:bg-blue-700 outline-none focus-visible:ring-4 focus-visible:ring-[#0528d6]/30 transition-all flex items-center justify-center gap-3"
        >
          J&apos;ai vérifié mon email, me connecter <ArrowRight size={18} aria-hidden="true" />
        </button>
      </div>
    );
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-5" noValidate>
      <fieldset className="space-y-2">
        <legend id={kindLabelId} className="text-xs font-bold text-slate-500 dark:text-slate-400 tracking-widest ml-1 italic">
          Vous êtes
        </legend>
        <div className="grid grid-cols-2 gap-3" role="radiogroup" aria-labelledby={kindLabelId}>
          {KIND_OPTIONS.map((option) => {
            const selected = kind === option.value;
            return (
              <button
                key={option.value}
                type="button"
                role="radio"
                aria-checked={selected}
                onClick={() => setKind(option.value)}
                className={`text-left p-3 rounded-xl border-2 outline-none focus-visible:ring-2 focus-visible:ring-[#0528d6] transition-all ${
                  selected
                    ? 'border-[#0528d6] bg-blue-50 dark:bg-blue-900/20'
                    : 'border-slate-100 dark:border-slate-800 hover:border-slate-300'
                }`}
              >
                <span className={`flex items-center gap-2 text-sm font-bold ${selected ? 'text-[#0528d6]' : 'text-slate-700 dark:text-slate-200'}`}>
                  {option.icon} {option.title}
                </span>
                <span className="block text-xs text-slate-500 dark:text-slate-400 mt-1">{option.hint}</span>
              </button>
            );
          })}
        </div>
        <p className="text-xs text-slate-500 dark:text-slate-400 ml-1">
          Ce choix ne fixe que l&apos;offre de départ ; vous pourrez en changer plus tard.
        </p>
      </fieldset>

      <div className="grid grid-cols-2 gap-4">
        <AuthInput
          label="Prénom"
          icon={<User />}
          placeholder="Jean"
          name="first_name"
          autoComplete="given-name"
          required
          invalid={submitted && !form.first_name.trim()}
          value={form.first_name}
          onChange={(v) => setForm({ ...form, first_name: v })}
        />
        <AuthInput
          label="Nom"
          icon={<User />}
          placeholder="Dupont"
          name="last_name"
          autoComplete="family-name"
          required
          invalid={submitted && !form.last_name.trim()}
          value={form.last_name}
          onChange={(v) => setForm({ ...form, last_name: v })}
        />
      </div>

      <AuthInput
        label="Email"
        icon={<Mail />}
        type="email"
        placeholder="vous@exemple.com"
        name="email"
        autoComplete="email"
        required
        invalid={submitted && !emailOk}
        value={form.email}
        onChange={(v) => setForm({ ...form, email: v })}
      />

      <div className="space-y-2">
        <AuthInput
          label="Mot de passe"
          icon={<Lock />}
          type="password"
          placeholder="••••••••••"
          name="new-password"
          autoComplete="new-password"
          required
          describedBy={passwordHelpId}
          invalid={submitted && !passwordOk}
          value={form.password}
          onChange={(v) => setForm({ ...form, password: v })}
        />
        <ul id={passwordHelpId} className="grid grid-cols-1 sm:grid-cols-2 gap-x-4 gap-y-1 ml-1" aria-label="Règles du mot de passe">
          {OWNER_PASSWORD_RULES.map((rule) => {
            const ok = rule.test(form.password);
            return (
              <li
                key={rule.id}
                className={`flex items-center gap-1.5 text-xs ${ok ? 'text-emerald-600 dark:text-emerald-400' : 'text-slate-500 dark:text-slate-400'}`}
              >
                {ok ? <CheckCircle2 size={14} aria-hidden="true" /> : <Circle size={14} aria-hidden="true" />}
                {rule.label}
                <span className="sr-only">{ok ? ' : respecté' : ' : non respecté'}</span>
              </li>
            );
          })}
        </ul>
      </div>

      <div aria-live="assertive" role="alert">
        {error && (
          <div className="p-3 bg-red-50 dark:bg-red-900/20 border-2 border-red-100 dark:border-red-900/30 text-red-600 dark:text-red-400 text-xs font-bold rounded-xl">
            {error}
          </div>
        )}
      </div>

      <button
        type="submit"
        disabled={loading}
        className="w-full py-4 bg-[#0528d6] text-white rounded-xl font-bold text-sm shadow-xl shadow-blue-600/20 hover:bg-blue-700 disabled:opacity-60 outline-none focus-visible:ring-4 focus-visible:ring-[#0528d6]/30 transition-all flex items-center justify-center gap-3 mt-4"
      >
        {loading ? (
          <>
            <Loader2 className="animate-spin size-5" aria-hidden="true" />
            <span>Création du compte…</span>
          </>
        ) : (
          <>
            {kind === 'FREELANCE' ? 'Créer mon compte freelance' : 'Créer mon compte agence'}
            <ArrowRight size={18} aria-hidden="true" />
          </>
        )}
      </button>
    </form>
  );
};
