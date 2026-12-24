/* eslint-disable @typescript-eslint/no-explicit-any */
'use client';
import React, { useState, useRef } from 'react';
import dynamic from 'next/dynamic';
import { X, Loader2, Clock, Globe, MapPin, Phone, Mail, Percent, Crosshair, LocateFixed, MapPinOff } from 'lucide-react';
import { Portal } from '@/consoles/organisation/components/Portal';
import { LogoUpload } from '@/consoles/organisation/components/LogoUpload';
import {
  PHONE_HINTS, PHONE_PLACEHOLDER, cleanPhoneInput, formatPhone, normalizePhone, phoneTypingError, validatePhone,
} from '@pwa-easy-rental/shared-services';
import type { GeoPoint } from '@pwa-easy-rental/shared-maps';
import { cityCenter, geolocationErrorMessage, toGeoPoint } from './agencyLocation';

// Leaflet touche `window` : carte chargée côté client uniquement.
const LocationPicker = dynamic(
  () => import('@pwa-easy-rental/shared-maps').then((m) => m.LocationPicker),
  {
    ssr: false,
    loading: () => (
      <div className="h-64 w-full rounded-2xl bg-slate-100 dark:bg-slate-800 animate-pulse flex items-center justify-center text-xs font-bold text-slate-500">
        Chargement de la carte…
      </div>
    ),
  },
);

type GeoMessage = { kind: 'info' | 'error'; text: string } | null;

/** Heures d'ouverture « 08:00-18:00 » → [début, fin], avec les valeurs par défaut. */
function splitWorkingHours(value: unknown): [string, string] {
  if (typeof value === 'string' && value.includes('-')) {
    const [start, end] = value.split('-');
    return [start || '08:00', end || '18:00'];
  }
  return ['08:00', '18:00'];
}

/**
 * Formulaire agence. L'état est initialisé UNE fois, à l'ouverture, depuis `initialData` : le parent
 * remonte le composant (prop `key`) quand on change d'agence. Un rafraîchissement de la liste pendant la
 * saisie ne réinitialise donc plus le formulaire.
 */
export const AgencyForm = ({ editingAgency, initialData, orgData, onSubmit, onClose, modalLoading, formError, t }: any) => {
  // Numéro tel qu'affiché à l'ouverture : une ancienne valeur non modifiée ne bloque pas l'enregistrement.
  const [initialPhone] = useState(() => formatPhone(String(initialData?.phone ?? '')));
  const [formData, setFormData] = useState(() => ({ ...initialData, phone: initialPhone }));
  const [startHour, setStartHour] = useState(() => splitWorkingHours(initialData?.workingHours)[0]);
  const [endHour, setEndHour] = useState(() => splitWorkingHours(initialData?.workingHours)[1]);
  const [phoneError, setPhoneError] = useState<string | null>(null);
  const [locating, setLocating] = useState(false);
  const [geoMessage, setGeoMessage] = useState<GeoMessage>(null);
  // Centre courant de la carte, pour placer l'épingle au clavier.
  const mapCenterRef = useRef<GeoPoint | null>(null);

  const position = toGeoPoint(formData.latitude, formData.longitude);
  const hadSavedPosition = Boolean(editingAgency) && toGeoPoint(initialData?.latitude, initialData?.longitude) !== null;

  const setPosition = (p: GeoPoint | null) =>
    setFormData((prev: any) => ({ ...prev, latitude: p?.latitude ?? null, longitude: p?.longitude ?? null }));

  const handleUseMyPosition = () => {
    setGeoMessage(null);
    if (typeof navigator === 'undefined' || !navigator.geolocation) {
      setGeoMessage({ kind: 'error', text: geolocationErrorMessage('unsupported') });
      return;
    }
    if (typeof window !== 'undefined' && window.isSecureContext === false) {
      setGeoMessage({ kind: 'error', text: geolocationErrorMessage('insecure') });
      return;
    }
    setLocating(true);
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setLocating(false);
        setPosition({
          latitude: Math.round(pos.coords.latitude * 1e6) / 1e6,
          longitude: Math.round(pos.coords.longitude * 1e6) / 1e6,
        });
        const accuracy = Math.round(pos.coords.accuracy);
        setGeoMessage({
          kind: 'info',
          text: `Position trouvée (précision ≈ ${accuracy} m). Faites glisser l'épingle pour l'ajuster si besoin.`,
        });
      },
      (err) => {
        setLocating(false);
        setGeoMessage({ kind: 'error', text: geolocationErrorMessage(err.code) });
      },
      { enableHighAccuracy: true, timeout: 15000, maximumAge: 60000 },
    );
  };

  const handlePinAtCenter = () => {
    if (!mapCenterRef.current) return;
    setGeoMessage(null);
    setPosition(mapCenterRef.current);
  };

  const handleClearPosition = () => {
    setGeoMessage(null);
    setPosition(null);
  };

  const handleLocalSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    // Téléphone d'agence : mobile ou fixe camerounais, envoyé en E.164.
    const rawPhone = String(formData.phone ?? '');
    const unchangedLegacy = Boolean(editingAgency) && rawPhone === initialPhone && rawPhone.trim() !== '';
    const error = validatePhone(rawPhone, 'CM');
    if (error && !unchangedLegacy) {
      setPhoneError(error);
      return;
    }
    const phone = normalizePhone(rawPhone, 'CM') ?? String(initialData?.phone ?? '');
    setPhoneError(null);
    const finalWorkingHours = formData.is24Hours ? '00:00-23:59' : `${startHour}-${endHour}`;
    // Le rayon de geofencing n'est plus saisi ni envoyé (aucun calcul ne l'utilise) : le serveur garde sa valeur.
    // eslint-disable-next-line @typescript-eslint/no-unused-vars
    const { geofenceRadius: _unusedGeofence, ...rest } = formData;
    const deposit = formData.depositPercentage === '' || formData.depositPercentage == null
      ? null
      : Number(formData.depositPercentage);
    onSubmit({
      ...rest,
      phone,
      workingHours: finalWorkingHours,
      depositPercentage: deposit,
      latitude: position?.latitude ?? null,
      longitude: position?.longitude ?? null,
      // Position enregistrée retirée : effacement explicite (sinon null = « non modifiée » côté serveur).
      clearLocation: !position && hadSavedPosition,
    });
  };

  return (
    <Portal>
      <div className="fixed inset-0 z-[1000] flex items-center justify-center p-2 md:p-4">
        <div className="absolute inset-0 bg-slate-900/60 backdrop-blur-md animate-in fade-in" onClick={onClose} />
        
        <form onSubmit={handleLocalSubmit} className="relative w-full max-w-4xl bg-white dark:bg-[#1a1d2d] rounded-[2.5rem] md:rounded-[3rem] shadow-2xl flex flex-col max-h-[95vh] md:max-h-[92vh] overflow-hidden border border-white/20 animate-in zoom-in">
          
          <div className="px-6 md:px-10 py-6 border-b border-slate-100 dark:border-slate-800 flex justify-between items-center bg-white dark:bg-[#1a1d2d]">
            <div className="text-left">
              <h3 className="text-lg md:text-xl font-black text-slate-900 dark:text-white uppercase italic tracking-tighter leading-none">
                {editingAgency ? t.agencies.modal.titleEdit : t.agencies.modal.titleAdd}
              </h3>
              <p className="text-xs text-slate-400 font-bold uppercase tracking-widest mt-1.5 italic">{t.sidebar.systemSubtitle}</p>
            </div>
            <button type="button" onClick={onClose} aria-label="Fermer" className="p-2 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-xl transition-colors"><X size={22} aria-hidden="true"/></button>
          </div>

          <div className="p-6 md:p-10 overflow-y-auto custom-scrollbar space-y-10 text-left">
            <div className="grid grid-cols-1 lg:grid-cols-3 gap-8 md:gap-10 items-start">
                <div className="lg:col-span-1">
                    <LogoUpload
                      value={formData.logoUrl}
                      onUploadSuccess={(url) => setFormData({ ...formData, logoUrl: url })}
                      t={t}
                      label={t.agencies.modal.logoLabel ?? "Logo de l'agence (facultatif)"}
                      required={false}
                      fallbackUrl={orgData?.logoUrl}
                      fallbackHint={t.agencies.modal.logoFallbackHint}
                    />
                </div>
                <div className="lg:col-span-2 grid grid-cols-1 md:grid-cols-2 gap-5 md:gap-6">
                    <FormInput label={t.agencies.modal.name} value={formData.name ?? ''} onChange={(v: any) => setFormData({...formData, name: v})} required maxLength={255} placeholder={t.agencies.modal.namePlaceholder} />
                    <FormInput label={t.agencies.modal.city} value={formData.city ?? ''} onChange={(v: any) => setFormData({...formData, city: v})} required maxLength={100} placeholder={t.agencies.modal.cityPlaceholder} />
                    <FormInput
                      label={t.agencies.modal.email}
                      type="email"
                      value={formData.email ?? ''}
                      onChange={(v: any) => setFormData({...formData, email: v})}
                      icon={<Mail size={14}/>}
                      placeholder={orgData?.email || t.agencies.modal.emailPlaceholder}
                      hint={t.agencies.modal.emailHint}
                      autoComplete="email"
                      maxLength={255}
                    />
                    <FormInput
                      label={t.agencies.modal.phone}
                      value={formData.phone}
                      onChange={(v: string) => {
                        const phone = cleanPhoneInput(v);
                        setPhoneError(phoneTypingError(phone, 'CM'));
                        setFormData({ ...formData, phone });
                      }}
                      required
                      type="tel"
                      icon={<Phone size={14} />}
                      inputMode="tel"
                      placeholder={PHONE_PLACEHOLDER}
                      hint={!editingAgency && initialPhone ? `${PHONE_HINTS.CM} Prérempli avec le numéro de l'organisation : modifiable.` : PHONE_HINTS.CM}
                      error={phoneError}
                      autoComplete="tel"
                    />
                </div>
            </div>

            <section className="space-y-6">
                <h4 className="text-xs font-black text-[#0528d6] dark:text-blue-400 uppercase italic border-b dark:border-slate-800 pb-2 flex items-center gap-2 tracking-widest"><Globe size={14}/> {t.onboarding.step2Title}</h4>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                    <div className="md:col-span-2">
                        <FormInput label={t.agencies.modal.address} value={formData.address ?? ''} onChange={(v: any) => setFormData({...formData, address: v})} required maxLength={255} icon={<MapPin size={14}/>} placeholder={t.agencies.modal.addressPlaceholder} />
                    </div>
                    <FormInput
                      label="Caution en % du montant (facultatif)"
                      type="number"
                      min={0}
                      max={100}
                      step="any"
                      value={formData.depositPercentage ?? ''}
                      onChange={(v: any) => setFormData({...formData, depositPercentage: v})}
                      icon={<Percent size={14}/>}
                      hint="0 = pas de caution"
                    />
                </div>

                <div className="space-y-3" role="group" aria-labelledby="agency-position-label">
                    <div>
                        <p id="agency-position-label" className="text-xs font-black text-slate-500 dark:text-slate-400 uppercase italic ml-1 tracking-widest">
                          Position de l'agence (facultatif)
                        </p>
                        <p id="agency-position-help" className="text-xs font-medium text-slate-500 dark:text-slate-400 ml-1 mt-1">
                          Cliquez sur la carte pour placer l'épingle, puis faites-la glisser pour l'ajuster.
                          Elle sert à la carte des agences du catalogue client et au lien Google Maps.
                        </p>
                    </div>
                    {/* TODO(géocodage) : proposer la position à partir de l'adresse quand le fournisseur sera choisi. */}
                    <div className="rounded-2xl overflow-hidden border-2 border-slate-100 dark:border-slate-800">
                        <LocationPicker
                          value={position}
                          onChange={(p: GeoPoint) => { setGeoMessage(null); setPosition(p); }}
                          fallbackCenter={cityCenter(formData.city)}
                          onViewChange={(c: GeoPoint) => { mapCenterRef.current = c; }}
                          className="h-64 w-full"
                          ariaLabel="Carte de position de l'agence : cliquez pour placer l'épingle"
                        />
                    </div>
                    <div className="flex flex-wrap gap-2">
                        <button
                          type="button"
                          onClick={handleUseMyPosition}
                          disabled={locating}
                          aria-describedby="agency-position-help"
                          className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-[#0528d6] text-white text-xs font-black uppercase tracking-wide hover:bg-blue-700 disabled:opacity-60 focus:outline-none focus-visible:ring-4 focus-visible:ring-blue-300 transition-colors"
                        >
                          {locating ? <Loader2 size={14} className="animate-spin" aria-hidden="true" /> : <LocateFixed size={14} aria-hidden="true" />}
                          {locating ? 'Recherche de la position…' : 'Utiliser ma position'}
                        </button>
                        <button
                          type="button"
                          onClick={handlePinAtCenter}
                          className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl border-2 border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 text-xs font-black uppercase tracking-wide hover:border-[#0528d6] hover:text-[#0528d6] focus:outline-none focus-visible:ring-4 focus-visible:ring-blue-300 transition-colors"
                        >
                          <Crosshair size={14} aria-hidden="true" />
                          Épingle au centre de la carte
                        </button>
                        <button
                          type="button"
                          onClick={handleClearPosition}
                          disabled={!position}
                          className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl border-2 border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 text-xs font-black uppercase tracking-wide hover:border-red-400 hover:text-red-600 disabled:opacity-40 disabled:pointer-events-none focus:outline-none focus-visible:ring-4 focus-visible:ring-red-200 transition-colors"
                        >
                          <MapPinOff size={14} aria-hidden="true" />
                          Retirer la position
                        </button>
                    </div>
                    <p className="text-xs font-medium text-slate-600 dark:text-slate-300 ml-1" aria-live="polite">
                      {position
                        ? <>Position choisie : <span className="font-mono">{position.latitude.toFixed(6)}, {position.longitude.toFixed(6)}</span></>
                        : 'Aucune position renseignée.'}
                    </p>
                    {!position && hadSavedPosition && (
                      <p className="text-xs font-bold text-amber-700 dark:text-amber-400 ml-1" role="status">
                        La position enregistrée sera retirée à l'enregistrement.
                      </p>
                    )}
                    {geoMessage && (
                      <p
                        role={geoMessage.kind === 'error' ? 'alert' : 'status'}
                        className={`text-xs font-bold ml-1 ${geoMessage.kind === 'error' ? 'text-red-600 dark:text-red-400' : 'text-emerald-700 dark:text-emerald-400'}`}
                      >
                        {geoMessage.text}
                      </p>
                    )}
                </div>
            </section>

            <section className="bg-slate-50 dark:bg-slate-900/50 p-6 md:p-8 rounded-[2.5rem] border border-slate-100 dark:border-slate-800 space-y-6 shadow-inner">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                    <h4 className="text-xs font-black text-slate-800 dark:text-white uppercase italic flex items-center gap-2 tracking-widest"><Clock size={16}/> {t.sidebar.status}</h4>
                    <label className="flex items-center gap-3 cursor-pointer group">
                        <input type="checkbox" checked={Boolean(formData.is24Hours)} onChange={e => setFormData({...formData, is24Hours: e.target.checked})} className="size-5 rounded-lg border-slate-300 text-[#0528d6] focus:ring-[#0528d6]" />
                        <span className="text-xs font-black uppercase text-slate-500 group-hover:text-[#0528d6] transition-colors italic">{t.agencies.modal.hours24}</span>
                    </label>
                </div>
                <div className={`grid grid-cols-1 sm:grid-cols-2 gap-6 transition-all duration-500 ${formData.is24Hours ? 'opacity-20 pointer-events-none grayscale' : 'opacity-100'}`}>
                    <FormInput label="Heure d'ouverture (facultatif)" type="time" value={startHour} onChange={(v:any) => setStartHour(v)} disabled={formData.is24Hours} />
                    <FormInput label="Heure de fermeture (facultatif)" type="time" value={endHour} onChange={(v:any) => setEndHour(v)} disabled={formData.is24Hours} />
                </div>
            </section>
          </div>

          <div className="px-6 md:px-10 py-7 border-t border-slate-100 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-900/50 flex flex-col gap-4">
            {formError && (
              <div role="alert" className="p-3 bg-red-50 dark:bg-red-900/20 border-2 border-red-100 dark:border-red-900/30 text-red-600 dark:text-red-400 text-xs font-bold rounded-xl">
                {formError}
              </div>
            )}
            <div className="flex flex-col sm:flex-row gap-4">
            <button type="button" onClick={onClose} className="flex-1 py-4 text-xs font-black text-slate-400 uppercase italic hover:text-red-500 transition-colors">{t.agencies.modal.cancel}</button>
            <button type="submit" disabled={modalLoading} aria-busy={modalLoading || undefined} className="flex-[2] py-4 bg-[#0528d6] text-white rounded-2xl font-black text-xs uppercase shadow-xl shadow-blue-600/20 hover:bg-blue-700 transition-all flex items-center justify-center gap-2 italic tracking-widest">
              {modalLoading ? <Loader2 className="animate-spin size-4" /> : t.agencies.modal.submit}
            </button>
            </div>
          </div>
        </form>
      </div>
    </Portal>
  );
};

const FormInput = ({
  label,
  value,
  onChange,
  type = 'text',
  required = false,
  icon,
  placeholder,
  maxLength,
  inputMode,
  hint,
  error,
  min,
  max,
  step,
  autoComplete,
  disabled,
}: any) => {
  const isEmail = type === 'email';
  const id = React.useId();
  return (
  <div className="space-y-1.5 w-full">
    <label htmlFor={id} className="text-xs font-black text-slate-500 dark:text-slate-400 uppercase italic ml-1 tracking-widest">
      {label}
      {required && <span className="sr-only"> (obligatoire)</span>}
    </label>
    <div className="relative group">
      {icon && <div className="absolute left-4 top-1/2 -translate-y-1/2 text-slate-300 group-focus-within:text-[#0528d6] transition-colors">{icon}</div>}
      <input
        id={id}
        type={type}
        min={min}
        max={max}
        step={step}
        aria-invalid={error ? true : undefined}
        aria-describedby={hint || error ? `${id}-help` : undefined}
        required={required}
        value={value}
        placeholder={placeholder}
        maxLength={maxLength}
        inputMode={inputMode}
        autoComplete={autoComplete}
        disabled={disabled}
        onChange={(e) => onChange(e.target.value)}
        className={`w-full ${icon ? 'pl-11' : 'px-4'} p-3.5 bg-slate-50 dark:bg-slate-900 border-2 rounded-2xl font-bold text-sm outline-none dark:text-white transition-all shadow-inner ${
          error ? 'border-red-300 focus:border-red-500' : 'border-slate-100 dark:border-slate-800 focus:border-[#0528d6]'
        } ${isEmail ? 'normal-case' : 'italic uppercase'}`}
      />
    </div>
    {hint && !error && (
      <p id={`${id}-help`} className="text-xs font-bold text-slate-500 dark:text-slate-400 italic ml-1">{hint}</p>
    )}
    {error && (
      <p id={`${id}-help`} role="alert" className="text-xs font-bold text-red-500 italic ml-1">{error}</p>
    )}
  </div>
  );
};