/* eslint-disable @typescript-eslint/no-explicit-any */
'use client';
import React, { useState, useEffect, useId } from 'react';
import { Loader2, UploadCloud, CheckCircle2 } from 'lucide-react';
import { extraService, resolveMediaDisplayUrl } from '@pwa-easy-rental/shared-services';

type LogoUploadProps = {
  value: string;
  onUploadSuccess: (url: string) => void;
  t: any;
  /** Libellé affiché ; par défaut celui du logo de l'organisation. */
  label?: string;
  /** Affiche l'astérisque « obligatoire » (vrai par défaut : logo de l'organisation à l'onboarding). */
  required?: boolean;
  /** Image affichée (atténuée) tant qu'aucun logo n'est choisi, ex. logo de l'organisation pour une agence. */
  fallbackUrl?: string | null;
  /** Texte sous le bloc quand l'image de repli est affichée. */
  fallbackHint?: string;
};

export const LogoUpload = ({
  value,
  onUploadSuccess,
  t,
  label,
  required = true,
  fallbackUrl,
  fallbackHint,
}: LogoUploadProps) => {
  const inputId = useId();
  const [uploading, setUploading] = useState(false);
  const [localPreview, setLocalPreview] = useState<string | null>(null);

  useEffect(() => {
    if (value) setLocalPreview(null);
  }, [value]);

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onload = (event) => {
      setLocalPreview(event.target?.result as string);
    };
    reader.readAsDataURL(file);

    const formData = new FormData();
    formData.append('file', file);

    setUploading(true);
    try {
      const res = await extraService.uploadMedia(formData);

      if (res.ok && res.data?.url) {
        const finalUrl = res.data.url;
        onUploadSuccess(finalUrl);
      } else {
        throw new Error(res.data?.message || "Erreur serveur");
      }
    } catch {
      // console.error("❌ Échec de l'upload :", error);
      setLocalPreview(null);
      alert(t.logoupload.errorAlert); // Traduction de l'alerte
    } finally {
      setUploading(false);
    }
  };

  const displayImage = localPreview || (value ? resolveMediaDisplayUrl(value) : null);
  const fallbackImage = !displayImage && fallbackUrl ? resolveMediaDisplayUrl(fallbackUrl) : null;

  return (
    <div className="space-y-2 group w-full">
      <label htmlFor={inputId} className="text-xs font-bold uppercase text-slate-500 dark:text-slate-400 tracking-wider ml-1 italic">
        {label ?? t.logoupload.label}
        {required && <span className="text-[#0528d6]" aria-hidden="true"> *</span>}
      </label>
      
      <div className={`
        relative h-40 w-full rounded-2xl border-2 border-dashed transition-all flex flex-col items-center justify-center overflow-hidden
        ${displayImage ? 'border-green-200 bg-green-50/30' : 'border-slate-200 bg-slate-50 hover:border-[#0528d6] hover:bg-white'}
      `}>
        
        <input 
          id={inputId}
          type="file" 
          onChange={handleFileChange} 
          accept="image/*" 
          aria-describedby={`${inputId}-hint`}
          aria-busy={uploading || undefined}
          className="absolute inset-0 opacity-0 cursor-pointer z-20 peer" 
          title=""
        />
        <span className="pointer-events-none absolute inset-0 rounded-2xl peer-focus-visible:ring-4 peer-focus-visible:ring-blue-300" aria-hidden="true" />

        <div className="relative z-10 flex flex-col items-center justify-center w-full h-full p-4 pointer-events-none">
          {uploading ? (
            <div className="flex flex-col items-center gap-3">
              <Loader2 className="animate-spin text-[#0528d6]" size={32} />
              <span className="text-xs font-black text-[#0528d6] uppercase tracking-widest" role="status">
                {t.logoupload.uploading}
              </span>
            </div>
          ) : displayImage ? (
            <div className="relative w-full h-full flex items-center justify-center">
               <img 
                src={displayImage} 
                alt="Preview" 
                className="max-w-full max-h-full object-contain" 
               />
               <div className="absolute bottom-0 right-0 bg-white dark:bg-slate-800 p-1.5 rounded-lg shadow-md border border-slate-100 flex items-center gap-2">
                  <CheckCircle2 className="text-green-500" size={14} />
                  <span className="text-xs font-black uppercase text-slate-500">
                    {t.logoupload.ready}
                  </span>
               </div>
            </div>
          ) : fallbackImage ? (
            <div className="relative w-full h-full flex flex-col items-center justify-center gap-2">
              <img src={fallbackImage} alt="" className="max-w-full max-h-[70%] object-contain opacity-50" />
              <p className="text-xs font-bold text-slate-500 uppercase tracking-tight">
                {t.logoupload.clickToChoose}
              </p>
            </div>
          ) : (
            <>
              <UploadCloud className="text-slate-300 mb-2 transition-colors group-hover:text-[#0528d6]" size={40} />
              <div className="text-center">
                  <p className="text-xs font-bold text-slate-500 uppercase tracking-tight">
                    {t.logoupload.clickToChoose}
                  </p>
                  <p id={`${inputId}-hint`} className="text-xs text-slate-500 italic">
                    {t.logoupload.hint}
                  </p>
              </div>
            </>
          )}
        </div>
      </div>
      {fallbackImage && fallbackHint && (
        <p className="text-xs font-bold text-slate-500 italic ml-1">{fallbackHint}</p>
      )}
    </div>
  );
};
