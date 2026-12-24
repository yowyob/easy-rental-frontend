/* eslint-disable @typescript-eslint/no-explicit-any */
'use client';
import React, { useState, useRef, useEffect, useId } from 'react';
import { X, Loader2, Hash, Wind, Image as ImageIcon, Trash2, UploadCloud, Banknote, ChevronDown, Info, Star } from 'lucide-react';
import { Portal } from '../../components/Portal';
import {
  extraService,
  resolveMediaDisplayUrl,
  buildVehicleSubmitData,
  validateVehicleForm,
  vehicleProductionYears,
  VEHICLE_EQUIPMENT,
} from '@pwa-easy-rental/shared-services';

/**
 * Formulaire véhicule unique, partagé par les consoles organisation et agence (P2-3 / P2-4).
 *
 * Visible : identification, tarifs (création), caractéristiques, équipements montrés au client, photos.
 * Repliable « Détails (facultatif) » : VIN, moteur, consommation, assurance.
 * Le statut n'est plus ici : il se gère dans « Tarifs & statut ».
 * `agencies` absent (console agence) : l'agence est imposée par la vue.
 */

/** Photos par véhicule : même limite que le backend (VehicleRequestValidator.MAX_IMAGES). */
const MAX_VEHICLE_PHOTOS = 8;

const LABELS = {
  fr: {
    titleNew: 'Nouveau véhicule',
    titleEdit: 'Modifier le véhicule',
    intro: 'Tous les champs sont obligatoires, sauf ceux marqués (facultatif).',
    optional: '(facultatif)',
    identity: 'Identification',
    brand: 'Marque',
    model: 'Modèle',
    plate: 'Immatriculation',
    agency: 'Agence',
    selectAgency: 'Choisir une agence…',
    category: 'Catégorie',
    selectCategory: 'Choisir une catégorie…',
    color: 'Couleur',
    year: 'Année de production',
    noYear: 'Non renseignée',
    pricing: 'Tarifs',
    pricePerDay: 'Prix par jour (FCFA)',
    pricePerDayHint: 'Sans prix par jour, le véhicule n\'apparaît pas au catalogue.',
    pricePerHour: 'Prix par heure (FCFA)',
    pricePerHourHint: 'Sans prix par heure, la location à l\'heure n\'est pas proposée au client.',
    pricingOnEdit: 'Les tarifs et le statut se modifient avec le bouton « Tarifs & statut » de la carte du véhicule.',
    specs: 'Caractéristiques',
    transmission: 'Boîte de vitesses',
    manual: 'Manuelle',
    automatic: 'Automatique',
    seats: 'Nombre de places',
    mileage: 'Kilométrage (km)',
    equipment: 'Équipements montrés au client',
    photos: 'Photos',
    addPhoto: 'Ajouter des photos',
    noPhotos: 'Aucune photo. Un véhicule avec photo est plus souvent réservé.',
    removePhoto: 'Retirer la photo',
    uploadError: 'Envoi de la photo impossible.',
    photosHint: `Jusqu'à ${MAX_VEHICLE_PHOTOS} photos, plusieurs à la fois. Conseil : avant, côté, arrière, intérieur, coffre. La photo principale est celle affichée au catalogue.`,
    mainPhoto: 'Principale',
    makeMain: 'Choisir comme photo principale',
    photosFull: `Maximum ${MAX_VEHICLE_PHOTOS} photos atteint : retirez-en une pour en ajouter une autre.`,
    photosTruncated: (added: number) => `${added} photo(s) ajoutée(s) : maximum ${MAX_VEHICLE_PHOTOS} photos par véhicule.`,
    someUploadsFailed: (failed: number) => `${failed} photo(s) n'ont pas pu être envoyées.`,
    details: 'Détails',
    detailsHint: 'VIN, moteur, consommation et assurance. Utiles en interne, rien n\'est obligatoire.',
    vin: 'VIN (numéro de châssis)',
    vinHint: 'Donnée interne, jamais montrée au client.',
    engineType: 'Type de moteur',
    horsepower: 'Puissance (ch)',
    capacity: 'Cylindrée (L)',
    fuelCity: 'Consommation en ville',
    fuelHighway: 'Consommation sur route',
    insurer: 'Assureur',
    policy: 'N° de police',
    expiry: 'Fin de l\'assurance',
    expiryHint: 'Une alerte s\'affiche sur la carte 30 jours avant l\'échéance.',
    cancel: 'Annuler',
    save: 'Enregistrer',
    create: 'Ajouter le véhicule',
  },
  en: {
    titleNew: 'New vehicle',
    titleEdit: 'Edit vehicle',
    intro: 'All fields are required unless marked (optional).',
    optional: '(optional)',
    identity: 'Identification',
    brand: 'Brand',
    model: 'Model',
    plate: 'Licence plate',
    agency: 'Agency',
    selectAgency: 'Select an agency…',
    category: 'Category',
    selectCategory: 'Select a category…',
    color: 'Colour',
    year: 'Production year',
    noYear: 'Not specified',
    pricing: 'Prices',
    pricePerDay: 'Price per day (FCFA)',
    pricePerDayHint: 'Without a daily price, the vehicle is not listed in the catalogue.',
    pricePerHour: 'Price per hour (FCFA)',
    pricePerHourHint: 'Without an hourly price, hourly rental is not offered to customers.',
    pricingOnEdit: 'Prices and status are changed with the “Prices & status” button on the vehicle card.',
    specs: 'Characteristics',
    transmission: 'Gearbox',
    manual: 'Manual',
    automatic: 'Automatic',
    seats: 'Seats',
    mileage: 'Mileage (km)',
    equipment: 'Equipment shown to customers',
    photos: 'Photos',
    addPhoto: 'Add photos',
    noPhotos: 'No photo yet. Vehicles with photos get booked more often.',
    removePhoto: 'Remove photo',
    uploadError: 'Photo upload failed.',
    photosHint: `Up to ${MAX_VEHICLE_PHOTOS} photos, several at once. Tip: front, side, back, interior, trunk. The main photo is the one shown in the catalogue.`,
    mainPhoto: 'Main',
    makeMain: 'Set as main photo',
    photosFull: `Maximum of ${MAX_VEHICLE_PHOTOS} photos reached: remove one to add another.`,
    photosTruncated: (added: number) => `${added} photo(s) added: ${MAX_VEHICLE_PHOTOS} photos maximum per vehicle.`,
    someUploadsFailed: (failed: number) => `${failed} photo(s) could not be uploaded.`,
    details: 'Details',
    detailsHint: 'VIN, engine, fuel consumption and insurance. Internal use, nothing is required.',
    vin: 'VIN (chassis number)',
    vinHint: 'Internal data, never shown to customers.',
    engineType: 'Engine type',
    horsepower: 'Power (hp)',
    capacity: 'Displacement (L)',
    fuelCity: 'City consumption',
    fuelHighway: 'Highway consumption',
    insurer: 'Insurer',
    policy: 'Policy number',
    expiry: 'Insurance end date',
    expiryHint: 'A warning appears on the card 30 days before the end date.',
    cancel: 'Cancel',
    save: 'Save',
    create: 'Add vehicle',
  },
};

const fieldClass =
  'w-full px-4 py-3 bg-slate-50 dark:bg-slate-900 border-2 border-slate-200 dark:border-slate-700 rounded-xl text-sm font-semibold text-slate-900 dark:text-white outline-none focus:border-[#0528d6] focus-visible:ring-2 focus-visible:ring-[#0528d6]/30 transition-all';

const hasAdvancedValues = (data: any) =>
  Boolean(
    data?.vinNumber ||
      data?.engineDetails?.type ||
      data?.engineDetails?.horsepower ||
      data?.engineDetails?.capacity ||
      data?.fuelEfficiency?.city ||
      data?.fuelEfficiency?.highway ||
      data?.insuranceDetails?.provider ||
      data?.insuranceDetails?.policy_number ||
      data?.insuranceDetails?.expiry
  );

export const VehicleFormModal = ({
  editingVehicle,
  agencies,
  categories,
  initialData,
  onSubmit,
  onClose,
  modalLoading,
  formError,
  backendError,
  t,
}: any) => {
  const L = t?.common?.cancel === 'Cancel' ? LABELS.en : LABELS.fr;
  const creating = !editingVehicle;
  const showAgency = Array.isArray(agencies);
  const [formData, setFormData] = useState<any>(initialData);
  const [localError, setLocalError] = useState('');
  const [uploading, setUploading] = useState(false);
  const [uploadError, setUploadError] = useState('');
  const [advancedOpen, setAdvancedOpen] = useState(() => hasAdvancedValues(initialData));
  const fileInputRef = useRef<HTMLInputElement>(null);
  const uid = useId();
  const id = (name: string) => `${uid}-${name}`;
  const years = vehicleProductionYears();
  const serverError = formError || backendError;

  useEffect(() => {
    setFormData(initialData);
    setUploadError('');
    setLocalError('');
    setAdvancedOpen(hasAdvancedValues(initialData));
  }, [initialData]);

  const set = (patch: Record<string, unknown>) => setFormData((prev: any) => ({ ...prev, ...patch }));
  const setNested = (group: string, patch: Record<string, unknown>) =>
    setFormData((prev: any) => ({ ...prev, [group]: { ...(prev[group] ?? {}), ...patch } }));

  const photos: string[] = formData.images ?? [];
  const photosFull = photos.length >= MAX_VEHICLE_PHOTOS;

  /** Envoie les fichiers choisis (plusieurs à la fois), dans la limite des places restantes. */
  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const selected = Array.from(e.target.files ?? []);
    if (fileInputRef.current) fileInputRef.current.value = '';
    if (selected.length === 0) return;

    const remaining = MAX_VEHICLE_PHOTOS - photos.length;
    if (remaining <= 0) {
      setUploadError(L.photosFull);
      return;
    }
    const files = selected.slice(0, remaining);

    setUploading(true);
    setUploadError('');
    const uploaded: string[] = [];
    let failed = 0;
    let lastMessage = '';
    for (const file of files) {
      const body = new FormData();
      body.append('file', file);
      try {
        const res = await extraService.uploadMedia(body);
        const url = res.data?.url as string | undefined;
        if (res.ok && url) {
          uploaded.push(url);
        } else {
          failed += 1;
          lastMessage = (res.data as { message?: string })?.message || L.uploadError;
        }
      } catch {
        failed += 1;
        lastMessage = L.uploadError;
      }
    }
    if (uploaded.length > 0) {
      setFormData((prev: any) => ({
        ...prev,
        images: [...(prev.images || []), ...uploaded].slice(0, MAX_VEHICLE_PHOTOS),
      }));
    }
    const notes: string[] = [];
    if (failed > 0) notes.push(files.length === 1 ? lastMessage : L.someUploadsFailed(failed));
    if (selected.length > files.length) notes.push(L.photosTruncated(uploaded.length));
    setUploadError(notes.join(' '));
    setUploading(false);
  };

  const removeImage = (index: number) => {
    setUploadError('');
    setFormData((prev: any) => ({ ...prev, images: prev.images.filter((_: any, i: number) => i !== index) }));
  };

  /** La photo principale est la première de la liste (carte, catalogue) : on la remonte en tête. */
  const makeMainImage = (index: number) => {
    setFormData((prev: any) => {
      const images = [...(prev.images || [])];
      const [picked] = images.splice(index, 1);
      return { ...prev, images: [picked, ...images] };
    });
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const error = validateVehicleForm(formData, { creating, requireAgency: showAgency });
    if (error) {
      setLocalError(error);
      return;
    }
    setLocalError('');
    onSubmit(buildVehicleSubmitData(formData, { creating }));
  };

  const shownError = localError || serverError;

  return (
    <Portal>
      <div className="fixed inset-0 z-[999] flex items-center justify-center p-4">
        <div className="absolute inset-0 bg-slate-900/60 backdrop-blur-xl animate-in fade-in" onClick={onClose} />
        <form
          onSubmit={handleSubmit}
          noValidate
          aria-labelledby={id('title')}
          className="relative w-full max-w-4xl bg-white dark:bg-[#1a1d2d] rounded-[2rem] shadow-2xl flex flex-col max-h-[95vh] overflow-hidden border border-white/20 animate-in zoom-in"
        >
          <div className="px-8 py-5 border-b border-slate-100 dark:border-slate-800 flex justify-between items-center gap-4">
            <div>
              <h3 id={id('title')} className="text-xl font-black text-slate-900 dark:text-white tracking-tight">
                {creating ? L.titleNew : L.titleEdit}
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400 font-medium mt-1">{L.intro}</p>
            </div>
            <button
              type="button"
              onClick={onClose}
              aria-label={L.cancel}
              className="p-2 bg-slate-50 dark:bg-slate-800 rounded-xl hover:text-red-500 transition-colors"
            >
              <X size={22} />
            </button>
          </div>

          <div className="p-8 overflow-y-auto custom-scrollbar space-y-10 text-left">
            {/* IDENTIFICATION */}
            <Section title={L.identity}>
              <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
                <Field id={id('brand')} label={L.brand} required>
                  <input id={id('brand')} required aria-required="true" autoComplete="off" className={fieldClass}
                         value={formData.brand ?? ''} placeholder="ex : Toyota"
                         onChange={(e) => set({ brand: e.target.value })} />
                </Field>
                <Field id={id('model')} label={L.model} required>
                  <input id={id('model')} required aria-required="true" autoComplete="off" className={fieldClass}
                         value={formData.model ?? ''} placeholder="ex : RAV4"
                         onChange={(e) => set({ model: e.target.value })} />
                </Field>
                <Field id={id('plate')} label={L.plate} required icon={<Hash size={14} />}>
                  <input id={id('plate')} required aria-required="true" autoComplete="off"
                         className={`${fieldClass} pl-10 font-mono`}
                         value={formData.licencePlate ?? ''} placeholder="LT-123-AB"
                         onChange={(e) => set({ licencePlate: e.target.value.toUpperCase() })} />
                </Field>

                {showAgency && (
                  <Field id={id('agency')} label={L.agency} required>
                    <select id={id('agency')} required aria-required="true" className={fieldClass}
                            value={formData.agencyId ?? ''} onChange={(e) => set({ agencyId: e.target.value })}>
                      <option value="">{L.selectAgency}</option>
                      {agencies.map((a: any) => <option key={a.id} value={a.id}>{a.name}</option>)}
                    </select>
                  </Field>
                )}

                <Field id={id('category')} label={L.category} required>
                  <select id={id('category')} required aria-required="true" className={fieldClass}
                          value={formData.categoryId ?? ''} onChange={(e) => set({ categoryId: e.target.value })}>
                    <option value="">{L.selectCategory}</option>
                    {(categories ?? []).map((c: any) => <option key={c.id} value={c.id}>{c.name}</option>)}
                  </select>
                </Field>

                <Field id={id('color')} label={L.color} optional={L.optional}>
                  <input id={id('color')} autoComplete="off" className={fieldClass}
                         value={formData.color ?? ''} placeholder="ex : Noir"
                         onChange={(e) => set({ color: e.target.value })} />
                </Field>

                <Field id={id('year')} label={L.year} optional={L.optional}>
                  <select id={id('year')} className={fieldClass}
                          value={formData.yearProduction ?? ''} onChange={(e) => set({ yearProduction: e.target.value })}>
                    <option value="">{L.noYear}</option>
                    {years.map((y) => <option key={y} value={String(y)}>{y}</option>)}
                  </select>
                </Field>
              </div>
            </Section>

            {/* TARIFS */}
            <Section title={L.pricing} icon={<Banknote size={16} />}>
              {creating ? (
                <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
                  <Field id={id('priceDay')} label={L.pricePerDay} required hint={L.pricePerDayHint}>
                    <input id={id('priceDay')} type="number" inputMode="numeric" min={1} step={1} required
                           aria-required="true" aria-describedby={`${id('priceDay')}-hint`} className={fieldClass}
                           value={formData.pricePerDay ?? ''} placeholder="ex : 35000"
                           onChange={(e) => set({ pricePerDay: e.target.value })} />
                  </Field>
                  <Field id={id('priceHour')} label={L.pricePerHour} optional={L.optional} hint={L.pricePerHourHint}>
                    <input id={id('priceHour')} type="number" inputMode="numeric" min={1} step={1}
                           aria-describedby={`${id('priceHour')}-hint`} className={fieldClass}
                           value={formData.pricePerHour ?? ''} placeholder="ex : 5000"
                           onChange={(e) => set({ pricePerHour: e.target.value })} />
                  </Field>
                </div>
              ) : (
                <p className="flex items-start gap-2 text-sm text-slate-600 dark:text-slate-300 bg-blue-50 dark:bg-blue-900/20 border border-blue-100 dark:border-blue-900 rounded-xl p-4">
                  <Info size={16} className="shrink-0 mt-0.5 text-[#0528d6]" aria-hidden="true" />
                  {L.pricingOnEdit}
                </p>
              )}
            </Section>

            {/* CARACTÉRISTIQUES */}
            <Section title={L.specs}>
              <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
                <Field id={id('transmission')} label={L.transmission}>
                  <select id={id('transmission')} className={fieldClass}
                          value={formData.transmission ?? 'MANUAL'} onChange={(e) => set({ transmission: e.target.value })}>
                    <option value="MANUAL">{L.manual}</option>
                    <option value="AUTOMATIC">{L.automatic}</option>
                  </select>
                </Field>
                <Field id={id('seats')} label={L.seats}>
                  <input id={id('seats')} type="number" inputMode="numeric" min={1} max={99} className={fieldClass}
                         value={formData.places ?? ''} onChange={(e) => set({ places: e.target.value })} />
                </Field>
                <Field id={id('mileage')} label={L.mileage} optional={L.optional}>
                  <input id={id('mileage')} type="number" inputMode="numeric" min={0} className={fieldClass}
                         value={formData.kilometrage ?? ''} placeholder="ex : 45000"
                         onChange={(e) => set({ kilometrage: e.target.value })} />
                </Field>
              </div>
            </Section>

            {/* ÉQUIPEMENTS */}
            <fieldset className="space-y-4">
              <legend className="text-sm font-black text-slate-900 dark:text-white flex items-center gap-2 border-b border-slate-100 dark:border-slate-800 pb-2 w-full">
                <Wind size={16} className="text-[#0528d6]" aria-hidden="true" /> {L.equipment}{' '}
                <span className="text-xs font-semibold text-slate-500">{L.optional}</span>
              </legend>
              <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
                {VEHICLE_EQUIPMENT.map(({ key, label, labelEn }) => (
                  <label
                    key={key}
                    className="flex items-center gap-3 p-3 bg-white dark:bg-slate-800 border-2 border-slate-100 dark:border-slate-700 rounded-xl cursor-pointer hover:border-[#0528d6] focus-within:border-[#0528d6] transition-all"
                  >
                    <input
                      type="checkbox"
                      checked={Boolean(formData.functionalities?.[key])}
                      onChange={(e) => setNested('functionalities', { [key]: e.target.checked })}
                      className="size-5 rounded border-slate-300 text-[#0528d6] focus:ring-[#0528d6]"
                    />
                    <span className="text-sm font-semibold text-slate-700 dark:text-slate-200">
                      {L === LABELS.en ? labelEn : label}
                    </span>
                  </label>
                ))}
              </div>
            </fieldset>

            {/* PHOTOS */}
            <Section
              title={<>{L.photos} <span className="text-xs font-semibold text-slate-500">{L.optional}</span></>}
              icon={<ImageIcon size={16} />}
              action={
                <>
                  <button
                    type="button"
                    onClick={() => fileInputRef.current?.click()}
                    disabled={uploading || photosFull}
                    title={photosFull ? L.photosFull : undefined}
                    className="px-4 py-2 disabled:opacity-50 disabled:cursor-not-allowed bg-blue-50 dark:bg-blue-900/30 text-[#0528d6] rounded-xl text-xs font-bold border border-blue-100 dark:border-blue-800 hover:bg-[#0528d6] hover:text-white transition-all flex items-center gap-2"
                  >
                    {uploading ? <Loader2 size={14} className="animate-spin" /> : <UploadCloud size={14} />} {L.addPhoto} ({photos.length}/{MAX_VEHICLE_PHOTOS})
                  </button>
                  <input type="file" ref={fileInputRef} onChange={handleFileUpload} className="hidden" accept="image/*" multiple />
                </>
              }
            >
              <p className="text-xs text-slate-500 dark:text-slate-400 mb-3">{L.photosHint}</p>
              {uploadError && (
                <p role="alert" className="text-sm font-semibold text-red-600 mb-3">{uploadError}</p>
              )}
              <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
                {photos.map((url: string, idx: number) => (
                  <div
                    key={`${url}-${idx}`}
                    className={`relative aspect-video rounded-2xl overflow-hidden border-2 group shadow-sm ${
                      idx === 0 ? 'border-[#0528d6]' : 'border-slate-100 dark:border-slate-800'
                    }`}
                  >
                    <img src={resolveMediaDisplayUrl(url)} className="w-full h-full object-cover" alt={`${formData.brand ?? ''} ${formData.model ?? ''} ${idx + 1}`.trim()} />
                    {idx === 0 ? (
                      <span className="absolute top-2 left-2 px-2 py-0.5 rounded-md bg-[#0528d6] text-white text-[10px] font-bold flex items-center gap-1 shadow">
                        <Star size={10} fill="currentColor" aria-hidden="true" /> {L.mainPhoto}
                      </span>
                    ) : (
                      <button
                        type="button"
                        onClick={() => makeMainImage(idx)}
                        aria-label={L.makeMain}
                        title={L.makeMain}
                        className="absolute top-2 left-2 p-1.5 bg-white/90 text-[#0528d6] rounded-lg opacity-0 group-hover:opacity-100 focus:opacity-100 transition-opacity shadow-lg"
                      >
                        <Star size={12} />
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => removeImage(idx)}
                      aria-label={L.removePhoto}
                      className="absolute top-2 right-2 p-1.5 bg-red-500 text-white rounded-lg opacity-0 group-hover:opacity-100 focus:opacity-100 transition-opacity shadow-lg"
                    >
                      <Trash2 size={12} />
                    </button>
                  </div>
                ))}
                {(formData.images ?? []).length === 0 && (
                  <div className="col-span-full py-8 border-2 border-dashed border-slate-200 dark:border-slate-700 rounded-2xl flex flex-col items-center justify-center text-slate-500">
                    <ImageIcon size={28} className="mb-2" aria-hidden="true" />
                    <p className="text-sm font-medium">{L.noPhotos}</p>
                  </div>
                )}
              </div>
            </Section>

            {/* DÉTAILS FACULTATIFS (repliable) */}
            <details
              open={advancedOpen}
              onToggle={(e) => setAdvancedOpen((e.currentTarget as HTMLDetailsElement).open)}
              className="group rounded-2xl border border-slate-200 dark:border-slate-700 bg-slate-50/60 dark:bg-slate-900/40"
            >
              <summary className="cursor-pointer list-none px-6 py-4 flex items-center justify-between gap-4 rounded-2xl focus-visible:outline focus-visible:outline-2 focus-visible:outline-[#0528d6]">
                <span>
                  <span className="text-sm font-black text-slate-900 dark:text-white">
                    {L.details} <span className="text-xs font-semibold text-slate-500">{L.optional}</span>
                  </span>
                  <span className="block text-xs text-slate-500 dark:text-slate-400 font-medium mt-0.5">{L.detailsHint}</span>
                </span>
                <ChevronDown size={18} aria-hidden="true" className="shrink-0 text-slate-500 transition-transform group-open:rotate-180" />
              </summary>
              <div className="px-6 pb-6 pt-2 grid grid-cols-1 md:grid-cols-3 gap-5">
                <div className="md:col-span-3">
                  <Field id={id('vin')} label={L.vin} optional={L.optional} hint={L.vinHint}>
                    <input id={id('vin')} autoComplete="off" maxLength={100} aria-describedby={`${id('vin')}-hint`}
                           className={`${fieldClass} font-mono`} value={formData.vinNumber ?? ''} placeholder="ex : JTDBR32E720123456"
                           onChange={(e) => set({ vinNumber: e.target.value.toUpperCase() })} />
                  </Field>
                </div>
                <Field id={id('engine')} label={L.engineType} optional={L.optional}>
                  <input id={id('engine')} autoComplete="off" className={fieldClass} value={formData.engineDetails?.type ?? ''}
                         placeholder="ex : Essence 4 cylindres" onChange={(e) => setNested('engineDetails', { type: e.target.value })} />
                </Field>
                <Field id={id('hp')} label={L.horsepower} optional={L.optional}>
                  <input id={id('hp')} type="number" inputMode="numeric" min={0} className={fieldClass}
                         value={formData.engineDetails?.horsepower ?? ''}
                         onChange={(e) => setNested('engineDetails', { horsepower: e.target.value })} />
                </Field>
                <Field id={id('cc')} label={L.capacity} optional={L.optional}>
                  <input id={id('cc')} type="number" inputMode="decimal" min={0} step="0.1" className={fieldClass}
                         value={formData.engineDetails?.capacity ?? ''}
                         onChange={(e) => setNested('engineDetails', { capacity: e.target.value })} />
                </Field>
                <Field id={id('fuelCity')} label={L.fuelCity} optional={L.optional}>
                  <input id={id('fuelCity')} autoComplete="off" className={fieldClass} value={formData.fuelEfficiency?.city ?? ''}
                         placeholder="ex : 8 L/100 km" onChange={(e) => setNested('fuelEfficiency', { city: e.target.value })} />
                </Field>
                <Field id={id('fuelRoad')} label={L.fuelHighway} optional={L.optional}>
                  <input id={id('fuelRoad')} autoComplete="off" className={fieldClass} value={formData.fuelEfficiency?.highway ?? ''}
                         placeholder="ex : 6 L/100 km" onChange={(e) => setNested('fuelEfficiency', { highway: e.target.value })} />
                </Field>
                <div className="hidden md:block" />
                <Field id={id('insurer')} label={L.insurer} optional={L.optional}>
                  <input id={id('insurer')} autoComplete="off" className={fieldClass} value={formData.insuranceDetails?.provider ?? ''}
                         onChange={(e) => setNested('insuranceDetails', { provider: e.target.value })} />
                </Field>
                <Field id={id('policy')} label={L.policy} optional={L.optional}>
                  <input id={id('policy')} autoComplete="off" className={fieldClass} value={formData.insuranceDetails?.policy_number ?? ''}
                         onChange={(e) => setNested('insuranceDetails', { policy_number: e.target.value })} />
                </Field>
                <Field id={id('expiry')} label={L.expiry} optional={L.optional} hint={L.expiryHint}>
                  <input id={id('expiry')} type="date" aria-describedby={`${id('expiry')}-hint`} className={fieldClass}
                         value={formData.insuranceDetails?.expiry ?? ''}
                         onChange={(e) => setNested('insuranceDetails', { expiry: e.target.value })} />
                </Field>
              </div>
            </details>
          </div>

          <div className="px-8 py-6 border-t border-slate-100 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-900/30 flex flex-col gap-4">
            {shownError && (
              <p role="alert" className="text-sm font-semibold text-red-600 text-center">{shownError}</p>
            )}
            <div className="flex gap-4">
              <button type="button" onClick={onClose} className="flex-1 py-4 text-sm font-bold text-slate-600 dark:text-slate-300 rounded-2xl hover:bg-slate-100 dark:hover:bg-slate-800">
                {L.cancel}
              </button>
              <button
                type="submit"
                disabled={modalLoading || uploading}
                className="flex-[2] py-4 bg-[#0528d6] text-white rounded-2xl font-black text-sm shadow-xl shadow-blue-600/20 hover:bg-blue-700 transition-all flex items-center justify-center gap-2 disabled:opacity-60"
              >
                {modalLoading ? <Loader2 className="animate-spin size-4" /> : creating ? L.create : L.save}
              </button>
            </div>
          </div>
        </form>
      </div>
    </Portal>
  );
};

const Section = ({
  title,
  icon,
  action,
  children,
}: {
  title: React.ReactNode;
  icon?: React.ReactNode;
  action?: React.ReactNode;
  children: React.ReactNode;
}) => (
  <section className="space-y-4">
    <div className="flex justify-between items-center gap-4 border-b border-slate-100 dark:border-slate-800 pb-2">
      <h4 className="text-sm font-black text-slate-900 dark:text-white flex items-center gap-2">
        {icon && <span className="text-[#0528d6]" aria-hidden="true">{icon}</span>}
        {title}
      </h4>
      {action}
    </div>
    {children}
  </section>
);

const Field = ({
  id,
  label,
  required,
  optional,
  hint,
  icon,
  children,
}: {
  id: string;
  label: string;
  required?: boolean;
  optional?: string;
  hint?: string;
  icon?: React.ReactNode;
  children: React.ReactNode;
}) => (
  <div className="space-y-1.5">
    <label htmlFor={id} className="block text-xs font-bold text-slate-700 dark:text-slate-300">
      {label}
      {optional && !required && <span className="font-medium text-slate-500"> {optional}</span>}
    </label>
    <div className="relative">
      {icon && <div className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400 pointer-events-none">{icon}</div>}
      {children}
    </div>
    {hint && <p id={`${id}-hint`} className="text-xs text-slate-500 dark:text-slate-400">{hint}</p>}
  </div>
);
