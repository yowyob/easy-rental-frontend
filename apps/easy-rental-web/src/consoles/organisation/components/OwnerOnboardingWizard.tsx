'use client';
import React, { useCallback, useEffect, useId, useRef, useState } from 'react';
import {
  Phone, Briefcase, Building2, ShieldCheck, CheckCircle2, Loader2, ArrowRight, LogOut,
  Sparkles, Hash, MapPin, Clock, ExternalLink, RefreshCw, KeyRound, AlertTriangle,
  Lock, Handshake,
} from 'lucide-react';
import {
  authService,
  ownerOnboardingService,
  rentalAuthorizationService,
  OWNER_ONBOARDING_STEPS,
  RENTAL_AUTHORIZATION_PERMISSIONS,
  resolveYowyobPortalUrl,
  PHONE_ERRORS,
  PHONE_HINTS,
  PHONE_PLACEHOLDER,
  cleanPhoneInput,
  formatPhone,
  normalizePhone,
  validatePhone,
} from '@pwa-easy-rental/shared-services';
import type { OwnerOnboardingStatus } from '@pwa-easy-rental/shared-services';
import { AuthInput } from './AuthInput';
import { fr } from '../locales/fr';

/* ------------------------------------------------------------------ */
/* Constantes et utilitaires                                           */
/* ------------------------------------------------------------------ */

const RESEND_COOLDOWN_SECONDS = 60;

const STEP_META: Record<string, { title: string; subtitle: string; icon: React.ReactNode }> = {
  PHONE: { title: 'Téléphone', subtitle: 'Vérification par SMS', icon: <Phone size={20} aria-hidden="true" /> },
  BUSINESS_PROFILE: { title: 'Profil professionnel', subtitle: 'Nom commercial, NIU, RCCM', icon: <Briefcase size={20} aria-hidden="true" /> },
  ORGANIZATION: { title: 'Organisation', subtitle: 'Votre espace Yowyob', icon: <Building2 size={20} aria-hidden="true" /> },
  MFA: { title: 'Double authentification', subtitle: 'Code par email', icon: <ShieldCheck size={20} aria-hidden="true" /> },
};

/** Étape purement frontend, après DONE : accord donné à Rental sur l'entreprise Yowyob. */
const AUTHORIZE_STEP = 'AUTHORIZE';
const WIZARD_STEPS: readonly string[] = [...OWNER_ONBOARDING_STEPS, AUTHORIZE_STEP];

type RentalAuthTexts = typeof fr.rentalAuthorization;

const PROFILE_FIELD_LABELS: Record<string, string> = {
  NIU: 'NIU (numéro d’identifiant unique)',
  RCCM: 'RCCM (registre du commerce)',
  ADRESSE: 'Adresse professionnelle',
};

const formatDate = (iso: string | null): string | null => {
  if (!iso) return null;
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return null;
  return date.toLocaleDateString('fr-FR', { day: 'numeric', month: 'long', year: 'numeric' });
};

/** Compte à rebours pour les boutons « renvoyer le code ». */
const useResendCooldown = () => {
  const [remaining, setRemaining] = useState(0);
  useEffect(() => {
    if (remaining <= 0) return undefined;
    const timer = window.setTimeout(() => setRemaining((r) => r - 1), 1000);
    return () => window.clearTimeout(timer);
  }, [remaining]);
  const start = useCallback(() => setRemaining(RESEND_COOLDOWN_SECONDS), []);
  return { remaining, start };
};

/* ------------------------------------------------------------------ */
/* Petits composants de présentation (charte de la console)            */
/* ------------------------------------------------------------------ */

const primaryBtn =
  'px-8 py-4 bg-[#0528d6] text-white rounded-2xl font-black uppercase text-xs shadow-xl shadow-blue-600/20 flex items-center justify-center gap-3 transition-all hover:bg-blue-700 hover:scale-[1.02] disabled:opacity-40 disabled:hover:scale-100 disabled:cursor-not-allowed italic tracking-widest outline-none focus-visible:ring-4 focus-visible:ring-[#0528d6]/30';
const secondaryBtn =
  'px-5 py-3 rounded-2xl border-2 border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 font-black uppercase text-xs flex items-center justify-center gap-2 transition-all hover:border-[#0528d6] hover:text-[#0528d6] disabled:opacity-50 disabled:cursor-not-allowed italic tracking-widest outline-none focus-visible:ring-2 focus-visible:ring-[#0528d6]';
const linkBtn =
  'text-xs font-bold text-slate-500 hover:text-[#0528d6] underline-offset-2 hover:underline rounded outline-none focus-visible:ring-2 focus-visible:ring-[#0528d6] disabled:opacity-50 disabled:no-underline disabled:cursor-not-allowed';

const ErrorBox = ({ message }: { message: string }) => (
  <div aria-live="assertive" role="alert">
    {message && (
      <div className="p-3 bg-red-50 dark:bg-red-900/20 border-2 border-red-100 dark:border-red-900/30 text-red-600 dark:text-red-400 text-sm font-bold rounded-xl">
        {message}
      </div>
    )}
  </div>
);

const InfoBox = ({ message }: { message: string }) => (
  <div aria-live="polite">
    {message && (
      <div className="p-3 bg-emerald-50 dark:bg-emerald-900/20 border-2 border-emerald-100 dark:border-emerald-900/30 text-emerald-700 dark:text-emerald-400 text-sm font-bold rounded-xl">
        {message}
      </div>
    )}
  </div>
);

const StepHeading = React.forwardRef<HTMLHeadingElement, { title: string; intro: React.ReactNode }>(
  ({ title, intro }, ref) => (
    <div className="mb-6">
      <h2
        ref={ref}
        tabIndex={-1}
        className="text-2xl font-black text-slate-900 dark:text-white uppercase italic tracking-tighter outline-none"
      >
        {title}
      </h2>
      <div className="text-sm text-slate-600 dark:text-slate-300 mt-2 leading-relaxed">{intro}</div>
    </div>
  ),
);
StepHeading.displayName = 'StepHeading';

/** Saisie d'un code reçu (SMS ou email) avec bouton « renvoyer le code ». */
const CodeForm = ({
  label, loading, onSubmit, onResend, resendRemaining, resendLoading, extraAction,
}: {
  label: string;
  loading: boolean;
  onSubmit: (code: string) => void;
  onResend: () => void;
  resendRemaining: number;
  resendLoading: boolean;
  extraAction?: React.ReactNode;
}) => {
  const [code, setCode] = useState('');
  const helpId = useId();
  const trimmed = code.trim();
  return (
    <form
      className="space-y-4"
      noValidate
      onSubmit={(e) => {
        e.preventDefault();
        if (trimmed) onSubmit(trimmed);
      }}
    >
      <AuthInput
        label={label}
        icon={<KeyRound />}
        placeholder="123456"
        inputMode="numeric"
        autoComplete="one-time-code"
        maxLength={10}
        required
        describedBy={helpId}
        value={code}
        onChange={(v) => setCode(v.replace(/\s/g, ''))}
      />
      <div id={helpId} className="flex flex-wrap items-center gap-x-4 gap-y-2">
        <button type="button" className={linkBtn} onClick={onResend} disabled={resendRemaining > 0 || resendLoading}>
          {resendLoading
            ? 'Envoi…'
            : resendRemaining > 0
              ? `Renvoyer le code (dans ${resendRemaining} s)`
              : 'Renvoyer le code'}
        </button>
        {extraAction}
      </div>
      <div className="flex justify-end pt-2">
        <button type="submit" className={primaryBtn} disabled={loading || !trimmed}>
          {loading ? <Loader2 className="animate-spin" size={18} aria-label="Vérification en cours" /> : <>Valider le code <ArrowRight size={18} aria-hidden="true" /></>}
        </button>
      </div>
    </form>
  );
};

/* ------------------------------------------------------------------ */
/* Étapes                                                              */
/* ------------------------------------------------------------------ */

type StepProps = {
  headingRef: React.Ref<HTMLHeadingElement>;
  onStatus: (status: OwnerOnboardingStatus) => void;
  /** Un code déjà envoyé est encore valable : on reprend directement sur sa saisie. */
  codePending?: boolean;
};

const PhoneStep = ({ headingRef, onStatus, codePending }: StepProps) => {
  const [phone, setPhone] = useState('');
  const [sentTo, setSentTo] = useState<string | null>(null);
  // Reprise après rechargement : code déjà envoyé, numéro inconnu côté navigateur.
  const [resumePending, setResumePending] = useState(Boolean(codePending));
  const [sending, setSending] = useState(false);
  const [confirming, setConfirming] = useState(false);
  const [error, setError] = useState('');
  const [info, setInfo] = useState(codePending ? 'Un code vous a déjà été envoyé par SMS : saisissez-le ci-dessous.' : '');
  const cooldown = useResendCooldown();
  const phoneHelpId = useId();

  const requestCode = async (target: string) => {
    setError('');
    setInfo('');
    setSending(true);
    const res = await ownerOnboardingService.requestPhoneCode(target);
    setSending(false);
    if (res.ok) {
      setSentTo(target);
      cooldown.start();
      const minutes = Math.max(1, Math.round(res.data.expires_in_seconds / 60));
      setInfo(`Code envoyé par SMS au ${formatPhone(target)}. Il est valable ${minutes} minute${minutes > 1 ? 's' : ''}.`);
      return;
    }
    if (res.status === 429) cooldown.start();
    setError(res.error);
  };

  const handlePhoneSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    // Le code part par SMS : seul un mobile camerounais est accepté, envoyé en E.164 (+2376XXXXXXXX).
    const invalid = validatePhone(phone, 'MOBILE_CM');
    const normalized = normalizePhone(phone, 'MOBILE_CM');
    if (invalid || !normalized) {
      setError(invalid ?? PHONE_ERRORS.mobilePrefix);
      return;
    }
    requestCode(normalized);
  };

  const confirmCode = async (code: string) => {
    setError('');
    setConfirming(true);
    const res = await ownerOnboardingService.confirmPhoneCode(code);
    setConfirming(false);
    if (res.ok) {
      onStatus(res.data);
      return;
    }
    if (res.status === 429) cooldown.start();
    setError(res.error);
  };

  return (
    <div className="space-y-5 animate-in slide-in-from-right-4">
      <StepHeading
        ref={headingRef}
        title="Vérifiez votre téléphone"
        intro="Yowyob exige un numéro de mobile vérifié. Nous vous envoyons un code par SMS."
      />
      {!sentTo && !resumePending ? (
        <form className="space-y-4" noValidate onSubmit={handlePhoneSubmit}>
          <AuthInput
            label="Numéro de mobile"
            icon={<Phone />}
            type="tel"
            placeholder={PHONE_PLACEHOLDER}
            autoComplete="tel"
            inputMode="tel"
            required
            describedBy={phoneHelpId}
            value={phone}
            onChange={(v: string) => setPhone(cleanPhoneInput(v))}
          />
          <p id={phoneHelpId} className="text-xs text-slate-500 dark:text-slate-400 ml-1">
            {PHONE_HINTS.MOBILE_CM}
          </p>
          <ErrorBox message={error} />
          <div className="flex justify-end pt-2">
            <button type="submit" className={primaryBtn} disabled={sending || !phone.trim() || cooldown.remaining > 0}>
              {sending ? (
                <Loader2 className="animate-spin" size={18} aria-label="Envoi en cours" />
              ) : cooldown.remaining > 0 ? (
                `Réessayer dans ${cooldown.remaining} s`
              ) : (
                <>Recevoir le code <ArrowRight size={18} aria-hidden="true" /></>
              )}
            </button>
          </div>
        </form>
      ) : (
        <>
          <InfoBox message={info} />
          <ErrorBox message={error} />
          <CodeForm
            label="Code reçu par SMS"
            loading={confirming}
            onSubmit={confirmCode}
            onResend={() => (sentTo ? requestCode(sentTo) : (setResumePending(false), setInfo('')))}
            resendRemaining={cooldown.remaining}
            resendLoading={sending}
            extraAction={
              <button
                type="button"
                className={linkBtn}
                onClick={() => { setSentTo(null); setResumePending(false); setInfo(''); setError(''); }}
              >
                Modifier le numéro
              </button>
            }
          />
        </>
      )}
    </div>
  );
};

const BusinessProfileStep = ({
  headingRef, onStatus, deadline, onTradeName,
}: StepProps & { deadline: string | null; onTradeName: (name: string) => void }) => {
  const [form, setForm] = useState({ trade_name: '', niu: '', rccm: '', business_address: '' });
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const niuHelpId = useId();
  const rccmHelpId = useId();
  const deadlineLabel = formatDate(deadline);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    const tradeName = form.trade_name.trim();
    const niu = form.niu.trim();
    const rccm = form.rccm.trim();
    const address = form.business_address.trim();
    // Mêmes règles que le serveur (OwnerOnboardingUseCaseImpl.businessProfileError) : Yowyob bloque
    // les comptes professionnels dont le NIU, le RCCM ou l'adresse manquent.
    if (!tradeName || !niu || !rccm || !address) {
      setError('Tous les champs sont obligatoires : Yowyob bloque les comptes professionnels dont le profil est incomplet.');
      return;
    }
    if (!/^[A-Za-z0-9]{8,20}$/.test(niu)) {
      setError('NIU invalide : 8 à 20 lettres et chiffres, sans espace (ex. M000123456789A).');
      return;
    }
    if (!/^[A-Za-z0-9/ .\-]{5,50}$/.test(rccm)) {
      setError('RCCM invalide : lettres, chiffres, « / », « - » ou « . » (ex. RC/DLA/2020/B/1234).');
      return;
    }
    if (address.length < 5) {
      setError('Adresse professionnelle trop courte : indiquez la rue, le quartier et la ville.');
      return;
    }
    setLoading(true);
    const res = await ownerOnboardingService.saveBusinessProfile({
      trade_name: tradeName,
      niu,
      rccm,
      business_address: address,
    });
    setLoading(false);
    if (res.ok) {
      onTradeName(tradeName);
      onStatus(res.data);
      return;
    }
    setError(res.error);
  };

  return (
    <div className="space-y-5 animate-in slide-in-from-right-4">
      <StepHeading
        ref={headingRef}
        title="Votre profil professionnel"
        intro={
          <>
            Yowyob exige ces informations pour tout compte professionnel : sans elles, le compte est bloqué
            {deadlineLabel ? <> le <strong>{deadlineLabel}</strong></> : ' après quelques semaines'}. Vous les trouverez
            sur votre attestation d’immatriculation (NIU) et votre extrait du registre du commerce (RCCM).
          </>
        }
      />
      <form className="space-y-4" noValidate onSubmit={handleSubmit}>
        <AuthInput
          label="Nom commercial *"
          icon={<Briefcase />}
          placeholder="Ex. Global Rent"
          autoComplete="organization"
          required
          value={form.trade_name}
          onChange={(v) => setForm({ ...form, trade_name: v })}
        />
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div className="space-y-1">
            <AuthInput
              label="NIU *"
              required
              icon={<ShieldCheck />}
              placeholder="M000123456789A"
              maxLength={20}
              describedBy={niuHelpId}
              value={form.niu}
              onChange={(v) => setForm({ ...form, niu: v.toUpperCase() })}
            />
            <p id={niuHelpId} className="text-xs text-slate-500 dark:text-slate-400 ml-1">Ex. M000123456789A</p>
          </div>
          <div className="space-y-1">
            <AuthInput
              label="RCCM ou n° de déclaration *"
              required
              maxLength={50}
              icon={<Hash />}
              placeholder="RC/DLA/2020/B/1234"
              describedBy={rccmHelpId}
              value={form.rccm}
              onChange={(v) => setForm({ ...form, rccm: v.toUpperCase() })}
            />
            <p id={rccmHelpId} className="text-xs text-slate-500 dark:text-slate-400 ml-1">Ex. RC/DLA/2020/B/1234</p>
          </div>
        </div>
        <AuthInput
          label="Adresse professionnelle *"
          required
          maxLength={255}
          icon={<MapPin />}
          placeholder="Rue, quartier, ville"
          autoComplete="street-address"
          value={form.business_address}
          onChange={(v) => setForm({ ...form, business_address: v })}
        />
        <ErrorBox message={error} />
        <div className="flex justify-end pt-2">
          <button type="submit" className={primaryBtn} disabled={loading}>
            {loading ? <Loader2 className="animate-spin" size={18} aria-label="Enregistrement en cours" /> : <>Enregistrer <ArrowRight size={18} aria-hidden="true" /></>}
          </button>
        </div>
      </form>
    </div>
  );
};

const OrganizationStep = ({
  headingRef, defaultName, kind, onCreated, onPortalRequired,
}: {
  headingRef: React.Ref<HTMLHeadingElement>;
  defaultName: string;
  kind: OwnerOnboardingStatus['kind'];
  /** CREATED ou PENDING_APPROVAL : le parent recharge /status pour savoir où reprendre. */
  onCreated: () => Promise<string | null>;
  onPortalRequired: (portalUrl: string | null) => void;
}) => {
  const [name, setName] = useState(defaultName);
  const [city, setCity] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  // 428 : le backend doit entrer dans l'espace Yowyob, ce qui exige le mot de passe du compte.
  const [needPassword, setNeedPassword] = useState(false);
  const [password, setPassword] = useState('');

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    const trimmed = name.trim();
    if (!trimmed) {
      setError('Le nom de l’organisation est obligatoire.');
      return;
    }
    const cityName = city.trim();
    if (cityName.length < 2) {
      setError('Indiquez la ville de votre siège : elle est affichée aux clients avec l’adresse.');
      return;
    }
    if (needPassword && !password) {
      setError('Saisissez votre mot de passe Yowyob pour continuer.');
      return;
    }
    setLoading(true);
    const res = await ownerOnboardingService.createOrganization(
      trimmed, needPassword ? password : undefined, cityName);
    if (!res.ok) {
      setLoading(false);
      if (res.status === 428) setNeedPassword(true);
      setError(res.error);
      return;
    }
    setPassword('');
    if (res.data.result === 'PORTAL_REQUIRED') {
      setLoading(false);
      onPortalRequired(res.data.portal_url);
      return;
    }
    const refreshError = await onCreated();
    setLoading(false);
    if (refreshError) {
      setError(`Organisation enregistrée, mais l’état de l’inscription n’a pas pu être rechargé : ${refreshError}`);
    }
  };

  return (
    <div className="space-y-5 animate-in slide-in-from-right-4">
      <StepHeading
        ref={headingRef}
        title={kind === 'FREELANCE' ? 'Votre espace freelance' : 'Votre organisation'}
        intro="Nous créons votre organisation dans Yowyob, avec son siège et les services Rental. Le nom et la ville seront visibles par vos clients ; le NIU, le RCCM et l’adresse de votre profil sont repris automatiquement."
      />
      <form className="space-y-4" noValidate onSubmit={handleSubmit}>
        <AuthInput
          label="Nom de l’organisation"
          icon={<Building2 />}
          placeholder="Ex. Global Rent Douala"
          autoComplete="organization"
          required
          value={name}
          onChange={setName}
        />
        <AuthInput
          label="Ville du siège"
          icon={<MapPin />}
          placeholder="Ex. Douala"
          autoComplete="address-level2"
          required
          maxLength={100}
          value={city}
          onChange={setCity}
        />
        {needPassword && (
          <AuthInput
            label="Mot de passe Yowyob"
            icon={<Lock />}
            type="password"
            placeholder="Votre mot de passe Yowyob"
            autoComplete="current-password"
            required
            value={password}
            onChange={setPassword}
          />
        )}
        <ErrorBox message={error} />
        <div className="flex justify-end pt-2">
          <button type="submit" className={primaryBtn} disabled={loading || !name.trim() || !city.trim()}>
            {loading ? (
              <>
                <Loader2 className="animate-spin" size={18} aria-hidden="true" />
                <span>Création en cours…</span>
              </>
            ) : (
              <>Créer l’organisation <ArrowRight size={18} aria-hidden="true" /></>
            )}
          </button>
        </div>
      </form>
    </div>
  );
};

const MfaStep = ({ headingRef, onStatus, codePending }: StepProps) => {
  const [codeSent, setCodeSent] = useState(Boolean(codePending));
  const [sending, setSending] = useState(false);
  const [confirming, setConfirming] = useState(false);
  const [error, setError] = useState('');
  const [info, setInfo] = useState('');
  const cooldown = useResendCooldown();

  const requestCode = async () => {
    setError('');
    setInfo('');
    setSending(true);
    const res = await ownerOnboardingService.requestMfaCode();
    setSending(false);
    if (res.ok) {
      setCodeSent(true);
      cooldown.start();
      const minutes = Math.max(1, Math.round(res.data.expires_in_seconds / 60));
      setInfo(`Code envoyé par email. Il est valable ${minutes} minute${minutes > 1 ? 's' : ''}.`);
      return;
    }
    if (res.status === 429) cooldown.start();
    setError(res.error);
  };

  const confirmCode = async (code: string) => {
    setError('');
    setConfirming(true);
    const res = await ownerOnboardingService.confirmMfaCode(code);
    setConfirming(false);
    if (res.ok) {
      onStatus(res.data);
      return;
    }
    if (res.status === 429) cooldown.start();
    setError(res.error);
  };

  return (
    <div className="space-y-5 animate-in slide-in-from-right-4">
      <StepHeading
        ref={headingRef}
        title="Double authentification"
        intro="Pour protéger votre organisation, chaque connexion demandera un code envoyé par email, en plus du mot de passe."
      />
      <InfoBox message={info} />
      <ErrorBox message={error} />
      {!codeSent ? (
        <div className="flex justify-end pt-2">
          <button type="button" className={primaryBtn} onClick={requestCode} disabled={sending || cooldown.remaining > 0}>
            {sending ? (
              <Loader2 className="animate-spin" size={18} aria-label="Envoi en cours" />
            ) : cooldown.remaining > 0 ? (
              `Réessayer dans ${cooldown.remaining} s`
            ) : (
              <>Recevoir le code par email <ArrowRight size={18} aria-hidden="true" /></>
            )}
          </button>
        </div>
      ) : (
        <CodeForm
          label="Code reçu par email"
          loading={confirming}
          onSubmit={confirmCode}
          onResend={requestCode}
          resendRemaining={cooldown.remaining}
          resendLoading={sending}
        />
      )}
    </div>
  );
};

/**
 * Dernière étape : l'entreprise autorise Rental sur son compte Yowyob (droits cochés par défaut).
 * « Plus tard » mène au tableau de bord comme avant ; l'accord reste possible dans Paramètres.
 * Rien à autoriser (organisation non reliée, déjà autorisée, route absente) : on passe directement.
 */
const AuthorizeRentalStep = ({
  headingRef, fallbackOrganizationId, texts, onFinish,
}: {
  headingRef: React.Ref<HTMLHeadingElement>;
  /** Id renvoyé par /status, utilisé seulement si /api/org/auth/me ne donne pas l'id local. */
  fallbackOrganizationId: string | null;
  texts: RentalAuthTexts;
  onFinish: () => void;
}) => {
  const [organizationId, setOrganizationId] = useState<string | null>(null);
  const [checking, setChecking] = useState(true);
  const [permissions, setPermissions] = useState<string[]>([...RENTAL_AUTHORIZATION_PERMISSIONS]);
  const [selected, setSelected] = useState<string[]>([...RENTAL_AUTHORIZATION_PERMISSIONS]);
  const [granting, setGranting] = useState(false);
  const [error, setError] = useState('');
  const legendId = useId();

  // Le titre n'existe qu'après la vérification : on y place le focus à ce moment-là.
  useEffect(() => {
    if (!checking && headingRef && typeof headingRef === 'object') headingRef.current?.focus();
  }, [checking, headingRef]);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      // L'id local Rental (celui des Paramètres) vient de /api/org/auth/me ; /status peut encore
      // renvoyer l'id Kernel tant que l'organisation n'est pas synchronisée.
      let id = fallbackOrganizationId;
      try {
        const me = await authService.getOrgUserMe();
        const localId = me.ok ? (me.data as { organization?: { id?: unknown } | null })?.organization?.id : null;
        if (localId) id = String(localId);
      } catch {
        // id de /status
      }
      if (cancelled) return;
      if (!id) {
        onFinish();
        return;
      }
      const res = await rentalAuthorizationService.get(id);
      if (cancelled) return;
      if (res.ok) {
        if (!res.data.kernel_linked || res.data.status === 'GRANTED') {
          onFinish();
          return;
        }
        setPermissions(res.data.required_permissions);
        setSelected(res.data.required_permissions);
      } else if (res.status === 404 || res.status === 409) {
        // Route pas encore déployée ou organisation non reliée au Kernel : rien à proposer ici.
        onFinish();
        return;
      }
      setOrganizationId(id);
      setChecking(false);
    })();
    return () => {
      cancelled = true;
    };
    // Une seule vérification à l'arrivée sur l'étape.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const toggle = (permission: string, checked: boolean) => {
    setError('');
    setSelected((prev) =>
      checked ? permissions.filter((p) => p === permission || prev.includes(p)) : prev.filter((p) => p !== permission),
    );
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!organizationId) return;
    if (selected.length === 0) {
      setError(texts.noneSelected);
      return;
    }
    setError('');
    setGranting(true);
    const res = await rentalAuthorizationService.grant(organizationId, selected);
    setGranting(false);
    if (res.ok) {
      onFinish();
      return;
    }
    setError(res.error);
  };

  if (checking) {
    return (
      <div className="flex items-center gap-3 text-sm text-slate-600 dark:text-slate-300" role="status">
        <Loader2 className="animate-spin text-[#0528d6]" size={18} aria-hidden="true" />
        {texts.checking}
      </div>
    );
  }

  const labels = texts.permissions as Record<string, string>;
  const partial = selected.length < permissions.length;

  return (
    <div className="space-y-5 animate-in slide-in-from-right-4">
      <StepHeading ref={headingRef} title={texts.wizardTitle} intro={texts.intro} />
      <form className="space-y-4" noValidate onSubmit={handleSubmit}>
        <fieldset className="space-y-3" aria-describedby={partial ? legendId : undefined}>
          <legend className="text-xs font-black uppercase text-slate-500 tracking-widest italic mb-3">
            {texts.permissionsLegend}
          </legend>
          {permissions.map((permission) => (
            <label
              key={permission}
              className="flex items-center gap-4 cursor-pointer p-4 rounded-2xl border-2 border-slate-100 dark:border-slate-800 hover:border-[#0528d6] transition-colors"
            >
              <input
                type="checkbox"
                checked={selected.includes(permission)}
                onChange={(e) => toggle(permission, e.target.checked)}
                className="size-5 rounded border-slate-300 text-[#0528d6] focus:ring-[#0528d6]"
              />
              <span className="text-sm font-bold text-slate-900 dark:text-white">{labels[permission] ?? permission}</span>
            </label>
          ))}
        </fieldset>
        {partial && (
          <p id={legendId} className="text-xs text-amber-700 dark:text-amber-300 ml-1">{texts.partialWarning}</p>
        )}
        <ErrorBox message={error} />
        <div className="flex flex-wrap items-center justify-end gap-4 pt-2">
          <button type="button" className={linkBtn} onClick={onFinish} disabled={granting}>
            {texts.later}
          </button>
          <button type="submit" className={primaryBtn} disabled={granting || selected.length === 0}>
            {granting ? (
              <>
                <Loader2 className="animate-spin" size={18} aria-hidden="true" />
                <span>{texts.granting}</span>
              </>
            ) : (
              <>{texts.grant} <ArrowRight size={18} aria-hidden="true" /></>
            )}
          </button>
        </div>
      </form>
    </div>
  );
};

/* ------------------------------------------------------------------ */
/* Écrans de fin                                                       */
/* ------------------------------------------------------------------ */

const PendingApprovalScreen = ({
  headingRef, status, onRefresh, onLogout,
}: {
  headingRef: React.Ref<HTMLHeadingElement>;
  status: OwnerOnboardingStatus;
  onRefresh: () => Promise<string | null>;
  onLogout: () => void;
}) => {
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [info, setInfo] = useState('');

  const refresh = async () => {
    setLoading(true);
    setError('');
    setInfo('');
    const err = await onRefresh();
    setLoading(false);
    if (err) setError(err);
    else setInfo('Toujours en attente de validation.');
  };

  return (
    <div className="space-y-5 animate-in fade-in">
      <div className="size-14 rounded-2xl bg-amber-50 dark:bg-amber-900/20 text-amber-600 flex items-center justify-center">
        <Clock size={28} aria-hidden="true" />
      </div>
      <StepHeading
        ref={headingRef}
        title="Votre organisation attend la validation de Yowyob"
        intro={
          <>
            {status.organization?.name ? <><strong>{status.organization.name}</strong> a bien été créée. </> : 'Votre organisation a bien été créée. '}
            Un administrateur de la plateforme Yowyob doit la valider avant que vous puissiez utiliser la console.
            Vous pouvez fermer cette page et revenir plus tard.
          </>
        }
      />
      <InfoBox message={info} />
      <ErrorBox message={error} />
      <div className="flex flex-wrap justify-end gap-3 pt-2">
        <button type="button" className={secondaryBtn} onClick={onLogout}>
          <LogOut size={16} aria-hidden="true" /> Se déconnecter
        </button>
        <button type="button" className={primaryBtn} onClick={refresh} disabled={loading}>
          {loading ? <Loader2 className="animate-spin" size={18} aria-label="Vérification en cours" /> : <><RefreshCw size={16} aria-hidden="true" /> Vérifier à nouveau</>}
        </button>
      </div>
    </div>
  );
};

const PortalRequiredScreen = ({
  headingRef, portalUrl, onLogout,
}: {
  headingRef: React.Ref<HTMLHeadingElement>;
  portalUrl: string;
  onLogout: () => void;
}) => (
  <div className="space-y-5 animate-in fade-in">
    <div className="size-14 rounded-2xl bg-blue-50 dark:bg-blue-900/20 text-[#0528d6] flex items-center justify-center">
      <ExternalLink size={28} aria-hidden="true" />
    </div>
    <StepHeading
      ref={headingRef}
      title="Créez votre organisation sur le portail Yowyob"
      intro="Yowyob n’autorise pas la création de votre organisation depuis Rental pour ce compte. Elle doit être créée directement sur le portail Yowyob."
    />
    <ol className="space-y-3 text-sm text-slate-700 dark:text-slate-200 list-decimal pl-5">
      <li>Ouvrez le portail Yowyob (nouvel onglet).</li>
      <li>Connectez-vous avec le même identifiant Yowyob et le même mot de passe.</li>
      <li>Créez votre organisation.</li>
      <li>Revenez ici et reconnectez-vous : Rental retrouvera votre organisation.</li>
    </ol>
    <div className="flex flex-wrap justify-end gap-3 pt-2">
      <a href={portalUrl} target="_blank" rel="noopener noreferrer" className={secondaryBtn}>
        <ExternalLink size={16} aria-hidden="true" /> Ouvrir le portail Yowyob
        <span className="sr-only"> (s’ouvre dans un nouvel onglet)</span>
      </a>
      <button type="button" className={primaryBtn} onClick={onLogout}>
        Je reviens me connecter <ArrowRight size={18} aria-hidden="true" />
      </button>
    </div>
  </div>
);

/* ------------------------------------------------------------------ */
/* Assistant                                                           */
/* ------------------------------------------------------------------ */

interface OwnerOnboardingWizardProps {
  initialStatus: OwnerOnboardingStatus;
  /** Appelé après l'étape « Autoriser Rental » (ou « Plus tard ») : la console normale prend le relais. */
  onDone: () => void;
  onLogout: () => void;
  /** Traductions de la console (fr par défaut) ; seule l'étape « Autoriser Rental » les utilise. */
  t?: { rentalAuthorization?: RentalAuthTexts };
}

/**
 * Assistant d'inscription du propriétaire : Téléphone → Profil professionnel → Organisation →
 * Double authentification, repris à `next_step` renvoyé par GET /api/owner-onboarding/status,
 * puis « Autoriser Rental » (étape purement frontend, montrée quand next_step passe à DONE).
 */
export const OwnerOnboardingWizard = ({ initialStatus, onDone, onLogout, t }: OwnerOnboardingWizardProps) => {
  const authTexts = t?.rentalAuthorization ?? fr.rentalAuthorization;
  const [status, setStatus] = useState<OwnerOnboardingStatus>(initialStatus);
  const [portalUrl, setPortalUrl] = useState<string | null>(null);
  const [tradeName, setTradeName] = useState('');
  const headingRef = useRef<HTMLHeadingElement>(null);
  const isFirstRender = useRef(true);

  // DONE : l'organisation existe, on montre l'étape « Autoriser Rental » avant la console.
  const applyStatus = useCallback((next: OwnerOnboardingStatus) => {
    setStatus(next);
  }, []);

  /** Recharge /status ; renvoie un message d'erreur, ou null si tout va bien. */
  const refreshStatus = useCallback(async (): Promise<string | null> => {
    const res = await ownerOnboardingService.getStatus();
    if (res.ok) {
      applyStatus(res.data);
      return null;
    }
    return res.error;
  }, [applyStatus]);

  const screen: string = portalUrl !== null ? 'PORTAL_REQUIRED' : status.next_step;

  // Place le focus sur le titre à chaque changement d'écran (lecteurs d'écran, clavier).
  useEffect(() => {
    if (isFirstRender.current) {
      isFirstRender.current = false;
      return;
    }
    headingRef.current?.focus();
  }, [screen]);

  const steps = WIZARD_STEPS;
  const currentIndex = steps.indexOf(status.next_step === 'DONE' ? AUTHORIZE_STEP : status.next_step);
  // PENDING_APPROVAL (ou portail) : étapes Yowyob terminées, autorisation pas encore possible.
  const allStepsDone = currentIndex === -1;
  const doneCount = allStepsDone ? steps.length - 1 : currentIndex;
  const stepNumber = allStepsDone ? steps.length : currentIndex + 1;
  const isDone = (i: number) => i < doneCount;
  const deadlineLabel = formatDate(status.profile_deadline);
  const showProfileReminder =
    status.profile_missing.length > 0 && (allStepsDone || currentIndex >= steps.indexOf('BUSINESS_PROFILE'));

  return (
    <div className="max-w-5xl w-full flex flex-col items-center animate-in fade-in duration-700 px-2">
      <div className="w-full mb-8 text-center">
        <div className="inline-flex items-center gap-2 px-4 py-1.5 bg-blue-50 dark:bg-blue-900/20 text-[#0528d6] rounded-full text-xs font-black uppercase tracking-widest border dark:border-blue-900/30 mb-4 italic">
          <Sparkles size={14} aria-hidden="true" />
          {allStepsDone ? 'Dernière ligne droite' : `Étape ${stepNumber} sur ${steps.length}`}
        </div>
        <h1 className="text-4xl md:text-5xl font-black text-slate-900 dark:text-white tracking-tighter uppercase italic leading-none">
          Finalisez votre <span className="text-[#0528d6]">inscription.</span>
        </h1>
      </div>

      <div className="w-full bg-white dark:bg-[#1a1d2d] rounded-[2.5rem] shadow-2xl border border-white dark:border-slate-800 overflow-hidden grid lg:grid-cols-12 min-h-[560px]">
        {/* Progression */}
        <nav aria-label="Progression de l’inscription" className="lg:col-span-4 bg-slate-50 dark:bg-[#080b14] border-b lg:border-b-0 lg:border-r dark:border-slate-800 p-8 flex flex-col">
          <div
            className="h-2 w-full bg-slate-200 dark:bg-slate-800 rounded-full overflow-hidden mb-8"
            role="progressbar"
            aria-label="Avancement"
            aria-valuemin={0}
            aria-valuemax={steps.length}
            aria-valuenow={doneCount}
          >
            <div
              className="h-full bg-[#0528d6] transition-all duration-500"
              style={{ width: `${(doneCount / steps.length) * 100}%` }}
            />
          </div>
          <ol className="flex flex-col gap-6">
            {steps.map((step: string, i: number) => {
              const meta = step === AUTHORIZE_STEP
                ? { title: authTexts.stepTitle, subtitle: authTexts.stepSubtitle, icon: <Handshake size={20} aria-hidden="true" /> }
                : STEP_META[step];
              const current = i === currentIndex && portalUrl === null;
              const done = isDone(i);
              return (
                <li
                  key={step}
                  aria-current={current ? 'step' : undefined}
                  className={`flex items-center gap-4 transition-all duration-500 ${current ? 'translate-x-2' : done ? '' : 'opacity-50'}`}
                >
                  <div
                    className={`size-12 shrink-0 rounded-2xl flex items-center justify-center shadow-lg transition-all ${
                      current
                        ? 'bg-[#0528d6] text-white scale-110 shadow-blue-600/20'
                        : done
                          ? 'bg-green-500 text-white'
                          : 'bg-white dark:bg-slate-800 text-slate-400'
                    }`}
                  >
                    {done ? <CheckCircle2 size={24} aria-hidden="true" /> : meta.icon}
                  </div>
                  <div className="flex flex-col text-left leading-tight">
                    <span className="text-xs font-black uppercase text-slate-500 tracking-widest italic">
                      Étape {i + 1}
                      <span className="sr-only">{done ? ' : terminée' : current ? ' : en cours' : ' : à venir'}</span>
                    </span>
                    <span className="text-sm font-black uppercase italic text-slate-900 dark:text-white">{meta.title}</span>
                    <span className="text-xs text-slate-500 dark:text-slate-400">{meta.subtitle}</span>
                  </div>
                </li>
              );
            })}
          </ol>
          <div className="mt-auto pt-8 border-t dark:border-slate-800">
            <button
              type="button"
              onClick={onLogout}
              className="flex items-center gap-3 text-slate-500 hover:text-red-500 rounded outline-none focus-visible:ring-2 focus-visible:ring-[#0528d6] transition-all font-black text-xs uppercase italic tracking-widest"
            >
              <LogOut size={16} aria-hidden="true" /> Se déconnecter
            </button>
          </div>
        </nav>

        {/* Contenu */}
        <div className="lg:col-span-8 p-6 md:p-12 flex flex-col text-left gap-6">
          {showProfileReminder && (
            <div className="p-4 rounded-2xl bg-amber-50 dark:bg-amber-900/20 border-2 border-amber-100 dark:border-amber-900/30 text-amber-800 dark:text-amber-300 text-sm flex gap-3">
              <AlertTriangle size={18} className="shrink-0 mt-0.5" aria-hidden="true" />
              <p>
                Profil professionnel à compléter{deadlineLabel ? <> avant le <strong>{deadlineLabel}</strong></> : ''} :{' '}
                {status.profile_missing.map((f) => PROFILE_FIELD_LABELS[f] ?? f).join(', ')}.
              </p>
            </div>
          )}

          {screen === 'PHONE' && (
            <PhoneStep headingRef={headingRef} onStatus={applyStatus} codePending={status.phone_code_pending} />
          )}
          {screen === 'BUSINESS_PROFILE' && (
            <BusinessProfileStep
              headingRef={headingRef}
              onStatus={applyStatus}
              deadline={status.profile_deadline}
              onTradeName={setTradeName}
            />
          )}
          {screen === 'ORGANIZATION' && (
            <OrganizationStep
              headingRef={headingRef}
              defaultName={status.organization?.name || tradeName}
              kind={status.kind}
              onCreated={refreshStatus}
              onPortalRequired={(url) => setPortalUrl(resolveYowyobPortalUrl(url ?? status.portal_url))}
            />
          )}
          {screen === 'MFA' && (
            <MfaStep headingRef={headingRef} onStatus={applyStatus} codePending={status.mfa_code_pending} />
          )}
          {screen === 'DONE' && (
            <AuthorizeRentalStep
              headingRef={headingRef}
              fallbackOrganizationId={status.organization?.id || null}
              texts={authTexts}
              onFinish={onDone}
            />
          )}
          {screen === 'PENDING_APPROVAL' && (
            <PendingApprovalScreen headingRef={headingRef} status={status} onRefresh={refreshStatus} onLogout={onLogout} />
          )}
          {screen === 'PORTAL_REQUIRED' && portalUrl !== null && (
            <PortalRequiredScreen headingRef={headingRef} portalUrl={portalUrl} onLogout={onLogout} />
          )}
        </div>
      </div>
    </div>
  );
};
