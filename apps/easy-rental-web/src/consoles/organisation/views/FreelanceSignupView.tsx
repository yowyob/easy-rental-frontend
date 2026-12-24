'use client';

import React from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { ArrowLeft, Check } from 'lucide-react';
import { OwnerSignupForm } from '../components/OwnerSignupForm';

/**
 * Inscription freelance : même parcours que l'organisation (POST /auth/owner/signup),
 * avec le type FREELANCE présélectionné. Le type ne choisit que le plan par défaut.
 */
export const FreelanceSignupView = () => {
  const router = useRouter();

  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-50 to-blue-50/40 dark:from-[#0b0e1a] dark:to-[#101425] py-10 px-4">
      <div className="max-w-xl mx-auto">
        <Link
          href="/organisation"
          className="inline-flex items-center gap-2 text-xs font-black italic tracking-widest uppercase text-slate-500 hover:text-[#0528d6] rounded outline-none focus-visible:ring-2 focus-visible:ring-[#0528d6] mb-6"
        >
          <ArrowLeft size={14} aria-hidden="true" /> Retour à la connexion
        </Link>

        <div className="bg-white dark:bg-[#0f1323] rounded-[2.5rem] shadow-xl border border-slate-100 dark:border-slate-800 p-8 md:p-12">
          <div className="mb-8 text-center">
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-blue-50 dark:bg-blue-900/20 text-xs font-black italic tracking-widest uppercase text-[#0528d6] mb-4">
              <Check size={12} aria-hidden="true" /> Espace freelance
            </div>
            <h1 className="text-2xl md:text-3xl font-black text-slate-900 dark:text-white uppercase italic tracking-tighter">
              Devenez loueur particulier
            </h1>
            <p className="text-sm text-slate-500 dark:text-slate-400 mt-2 font-medium">
              Créez votre compte pour publier vos véhicules à louer. Après la vérification de votre email,
              vous compléterez votre téléphone, votre profil professionnel et votre espace.
            </p>
          </div>

          <OwnerSignupForm initialKind="FREELANCE" onBackToLogin={() => router.push('/organisation')} />

          <p className="mt-6 text-center text-xs font-bold italic uppercase tracking-widest text-slate-500">
            Vous représentez une société ?{' '}
            <Link
              href="/organisation"
              className="text-[#0528d6] hover:underline rounded outline-none focus-visible:ring-2 focus-visible:ring-[#0528d6]"
            >
              Connexion / inscription agence
            </Link>
          </p>
        </div>
      </div>
    </div>
  );
};
