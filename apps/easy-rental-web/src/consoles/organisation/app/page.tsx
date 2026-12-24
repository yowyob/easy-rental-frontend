/* eslint-disable @typescript-eslint/no-explicit-any */
'use client';
import React, { useState, useEffect, useCallback } from 'react';
import { authService, clearAuthSession, initAuthSessionWatcher, getStoredToken, markFirstUsageDone, ownerOnboardingService } from '@pwa-easy-rental/shared-services';
import type { OwnerOnboardingStatus } from '@pwa-easy-rental/shared-services';
import { PlatformFeedbackPrompt } from '@shared-ui/components/ui/PlatformFeedbackPrompt';
import { SupportChatWidget } from '@pwa-easy-rental/shared-ui';

import { Sidebar } from '../components/Sidebar';
import { Header } from '../components/Header';
import { AuthView } from '../views/AuthView';
import { DashboardView } from '../views/DashboardView';
import { AgenciesView } from '../views/AgenciesView';
import { RolesView } from '../views/RolesView';
import { StaffView } from '../views/StaffView';
import { VehiclesView } from '../views/VehiclesView';
import { VehicleCategoriesView } from '../views/VehicleCategoriesView';
import { SubscriptionView } from '../views/SubscriptionView';
import { ProfileView } from '../views/ProfileView';
import { OrganizationSettingsView } from '../views/OrganizationSettingsView';
import { NotificationsView } from '../views/NotificationsView';
import { OnboardingStepper } from '../components/OnboardingStepper';
import { OwnerOnboardingWizard } from '../components/OwnerOnboardingWizard';
import { GovernanceBanner } from '../components/GovernanceBanner';
import { RentalAuthorizationBanner } from '../components/RentalAuthorizationBanner';
import { ReservationsView } from '../views/ReservationsView';
import { RentalsView } from '../views/RentalsView';
import { TransactionsView } from '../views/TransactionsView';
import { FreelanceVehiclesView } from '../views/freelance/FreelanceVehiclesView';
import { FreelanceDriversView } from '../views/freelance/FreelanceDriversView';
import { FreelanceReservationsView } from '../views/freelance/FreelanceReservationsView';
import { FreelanceRentalsView } from '../views/freelance/FreelanceRentalsView';
import { FreelanceTransactionsView } from '../views/freelance/FreelanceTransactionsView';
import { UpgradeToCompanyView } from '../views/freelance/UpgradeToCompanyView';

import { Loader2 } from 'lucide-react';
import { fr } from '../locales/fr';
import { en } from '../locales/en';
import { fr as agencyFr } from '../../agency/locales/fr';
import { en as agencyEn } from '../../agency/locales/en';

export default function OrganisationDashboard() {
  const [currentView, setCurrentView] = useState<string>('DASHBOARD');
  const [lang, setLang] = useState<'FR' | 'EN'>('FR');
  const [darkMode, setDarkMode] = useState(false);
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [deferredPrompt, setDeferredPrompt] = useState<any>(null);

  const [isAuth, setIsAuth] = useState(false);
  const [isLoading, setIsLoading] = useState(true);
  const [isOnboarded, setIsOnboarded] = useState(false);
  const [userData, setUserData] = useState<any>(null);
  const [orgData, setOrgData] = useState<any>(null);
  // Inscription propriétaire (Kernel) en cours : null = rien à finaliser (ou backend sans ces routes).
  const [ownerOnboarding, setOwnerOnboarding] = useState<OwnerOnboardingStatus | null>(null);
  // Assistant d'inscription terminé (next_step = DONE) : nom de l'organisation Yowyob qu'il a créée.
  const [ownerWizardDone, setOwnerWizardDone] = useState<{ organizationName: string | null } | null>(null);

  const t = lang === 'FR' ? fr : en;
  const agencyT = lang === 'FR' ? agencyFr : agencyEn;
  const isFreelance = (orgData?.accountType || '').toUpperCase() === 'FREELANCE';

  const fetchProfile = useCallback(async () => {
    try {
      const meRes = await authService.getOrgUserMe();
      if (meRes.ok && meRes.data) {
        const { user, organization } = meRes.data;
        if (user) {
          setOrgData(organization);
          setUserData(user);
          setIsOnboarded(Boolean(meRes.data.isOnboarded));
          setIsAuth(true);
          markFirstUsageDone();
          return true;
        }
      }
      // Si on arrive ici, c'est que l'appel a échoué
      clearAuthSession();
      setIsAuth(false);
      return false;
    } catch {
      // console.error("Erreur profile:", e);
      setIsAuth(false);
      return false;
    } finally {
      setIsLoading(false);
    }
  }, []);

  /**
   * Vérifie l'état de l'inscription propriétaire. Renvoie true si l'assistant doit s'afficher
   * (next_step != DONE). En cas d'échec (ex. backend sans ces routes), on ne bloque pas la console.
   */
  const checkOwnerOnboarding = useCallback(async (): Promise<boolean> => {
    try {
      const res = await ownerOnboardingService.getStatus();
      if (res.ok && res.data.next_step !== 'DONE') {
        setOwnerWizardDone(null);
        setOwnerOnboarding(res.data);
        return true;
      }
      setOwnerWizardDone(res.ok ? { organizationName: res.data.organization?.name ?? null } : null);
      if (!res.ok) {
        console.info('[owner-onboarding] état indisponible, console normale :', res.status, res.error);
      }
    } catch (e) {
      setOwnerWizardDone(null);
      console.info('[owner-onboarding] état indisponible, console normale :', e);
    }
    setOwnerOnboarding(null);
    return false;
  }, []);

  /** Après obtention d'un jeton : assistant d'inscription si nécessaire, sinon profil organisation. */
  const loadSession = useCallback(async (): Promise<boolean> => {
    const needsWizard = await checkOwnerOnboarding();
    if (needsWizard) {
      // Le compte n'a pas forcément encore d'organisation : on n'appelle pas /api/org/auth/me.
      setIsAuth(true);
      setIsLoading(false);
      return true;
    }
    return fetchProfile();
  }, [checkOwnerOnboarding, fetchProfile]);

  useEffect(() => {
    const handleBeforeInstallPrompt = (e: any) => { 
      e.preventDefault(); 
      setDeferredPrompt(e); 
    };
    window.addEventListener('beforeinstallprompt', handleBeforeInstallPrompt);

    const savedTheme = localStorage.getItem('theme');
    const savedLang = localStorage.getItem('lang');
    if (savedLang === 'EN' || savedLang === 'FR') {
      setLang(savedLang);
    }

  if (savedTheme === 'dark') {
    document.documentElement.classList.add('dark');
    setDarkMode(true);
  } else {
    document.documentElement.classList.remove('dark');
    setDarkMode(false);
  }


    const token = getStoredToken();
    if (token) {
      authService.setToken(token);
      loadSession();
    } else {
      setIsLoading(false);
    }

    const stopWatcher = initAuthSessionWatcher(() => {
      setIsAuth(false);
      setUserData(null);
      setOrgData(null);
      setOwnerOnboarding(null);
      alert('Session expirée. Reconnectez-vous.');
    });

    const onSessionExpired = () => {
      setIsAuth(false);
      setOwnerOnboarding(null);
      setUserData(null);
      setOrgData(null);
    };
    window.addEventListener('auth:session-expired', onSessionExpired);

    return () => {
      window.removeEventListener('beforeinstallprompt', handleBeforeInstallPrompt);
      window.removeEventListener('auth:session-expired', onSessionExpired);
      stopWatcher();
    };
  }, [loadSession]);

  const persistTokenAndFetchProfile = async (token: string) => {
    authService.setToken(token);
    return loadSession();
  };

  const handleAuthAction = async (
    _isSignUp: boolean,
    form: any,
    mfa?: { token: string; code: string }
  ): Promise<boolean | { mfaRequired: true; mfaToken: string; mfaChannel?: string } | { error: string }> => {
    try {
      if (mfa) {
        const mfaRes = await authService.confirmMfa(mfa.token, mfa.code);
        if ('ok' in mfaRes && mfaRes.ok) {
          return await persistTokenAndFetchProfile(mfaRes.token);
        }
        return { error: ('error' in mfaRes && mfaRes.error) || 'Code MFA invalide' };
      }

      // L'inscription passe désormais par OwnerSignupForm (POST /auth/owner/signup) :
      // ce gestionnaire ne fait plus que la connexion.
      const loginRes = await authService.login({ email: form.email, password: form.password });
      if ('mfaRequired' in loginRes && loginRes.mfaRequired) {
        return {
          mfaRequired: true,
          mfaToken: loginRes.mfaToken,
          mfaChannel: loginRes.mfaChannel,
        };
      }
      if ('ok' in loginRes && loginRes.ok) {
        const profileOk = await persistTokenAndFetchProfile(loginRes.token);
        if (!profileOk) {
          return {
            error: 'Connexion réussie mais le profil organisation est inaccessible. Vérifiez que le backend local tourne sur le port 8081.',
          };
        }
        return true;
      }
      const loginErr = ('error' in loginRes && loginRes.error) || '';
      if (authService.isEmailVerificationError(loginErr)) {
        return {
          error: 'Email non vérifié : cliquez sur le lien reçu par email (pensez aux spams), puis reconnectez-vous.',
        };
      }
      return { error: loginErr || 'Connexion impossible. Vérifiez email et mot de passe.' };
    } catch {
      return { error: 'Erreur réseau ou serveur indisponible.' };
    }
  };

  const toggleTheme = () => {
    const next = !darkMode;
    setDarkMode(next);
    document.documentElement.classList.toggle('dark');
    localStorage.setItem('theme', next ? 'dark' : 'light');
  };

  const handleSetLang = (next: 'FR' | 'EN') => {
    setLang(next);
    localStorage.setItem('lang', next);
  };

  const handleInstallApp = async () => {
    if (deferredPrompt) {
      deferredPrompt.prompt();
      const choice = await deferredPrompt.userChoice;
      if (choice?.outcome === 'accepted') setDeferredPrompt(null);
      return;
    }
    const isIOS = /iphone|ipad|ipod/i.test(navigator.userAgent);
    if (isIOS) {
      alert(
        lang === 'FR'
          ? 'Sur iPhone/iPad : appuyez sur Partager puis « Sur l’écran d’accueil » pour installer Easy Rental.'
          : 'On iPhone/iPad: tap Share, then “Add to Home Screen” to install Easy Rental.'
      );
      return;
    }
    alert(t.installNotice || t.hero?.installNotice || 'Utilisez Chrome ou Edge pour installer l’application.');
  };

  if (isLoading) return (
    <div className="h-screen flex items-center justify-center bg-[#f4f7fe] dark:bg-[#080b14]">
      <Loader2 className="animate-spin text-[#0528d6] size-12" />
    </div>
  );

  if (!isAuth) return (
    <AuthView onAuth={handleAuthAction} lang={lang} setLang={handleSetLang} darkMode={darkMode} toggleTheme={toggleTheme} t={t} />
  );

  if (ownerOnboarding) return (
    <div className="min-h-screen flex flex-col items-center justify-center bg-[#f4f7fe] dark:bg-[#080b14] p-6">
      <OwnerOnboardingWizard
        initialStatus={ownerOnboarding}
        onDone={() => {
          setOwnerWizardDone({ organizationName: ownerOnboarding.organization?.name ?? null });
          setOwnerOnboarding(null);
          setIsLoading(true);
          fetchProfile();
        }}
        onLogout={() => { clearAuthSession(); window.location.reload(); }}
        t={t}
      />
    </div>
  );

  // Assistant d'inscription terminé : l'organisation Yowyob existe déjà. Si sa fiche locale est là,
  // rien d'indispensable ne manque (console directement) ; sinon l'ancien écran ne sert plus qu'à
  // compléter le profil local, sans redemander le nom (voir OnboardingStepper.localProfileOnly).
  if (!isOnboarded && !(ownerWizardDone && orgData)) return (
    <div className="min-h-screen flex flex-col items-center justify-center bg-[#f4f7fe] dark:bg-[#080b14] p-6">
      <OnboardingStepper
        orgId={orgData?.id}
        initialName={orgData?.name || ownerWizardDone?.organizationName}
        initialOrg={orgData}
        localProfileOnly={Boolean(ownerWizardDone)}
        userEmail={userData?.email}
        onComplete={() => { setIsOnboarded(true); fetchProfile(); }} 
        onLogout={() => { clearAuthSession(); window.location.reload(); }} 
        t={t} 
      />
    </div>
  );

  return (
    <div className="flex h-screen bg-white dark:bg-[#080b14] overflow-hidden transition-colors duration-500">
      <Sidebar
        currentView={currentView}
        setCurrentView={setCurrentView}
        sidebarOpen={sidebarOpen}
        setSidebarOpen={setSidebarOpen}
        handleInstall={handleInstallApp}
        handleLogout={() => { clearAuthSession(); window.location.reload(); }}
        userData={userData}
        accountType={orgData?.accountType}
        t={t}
      />
      <main className="flex-1 flex flex-col overflow-hidden relative">
        <PlatformFeedbackPrompt feedbackUrl="https://rental.yowyob.com/feedback" />
        <Header 
          title={t.views[currentView as 'DASHBOARD' || 'AGENCIES' || 'ROLES' || 'STAFF' || 'SUBSCRIPTION'] || currentView} 
          setCurrentView={setCurrentView} 
          orgData={orgData} 
          lang={lang} 
          setLang={handleSetLang} 
          darkMode={darkMode} 
          toggleTheme={toggleTheme} 
          setSidebarOpen={setSidebarOpen} 
          onInstall={handleInstallApp} 
          hasPrompt={!!deferredPrompt} 
          t={t} 
        />
        <div className="flex-1 overflow-y-auto p-4 md:p-10 bg-[#f4f7fe] dark:bg-[#0f1323] custom-scrollbar text-left">
          <div className="max-w-[1600px] mx-auto">
            <GovernanceBanner orgData={orgData} />
            {currentView === 'DASHBOARD' && (
              <RentalAuthorizationBanner
                organizationId={orgData?.id}
                onOpenSettings={() => setCurrentView('SETTINGS')}
                texts={t.rentalAuthorization}
              />
            )}
            {currentView === 'DASHBOARD' && <DashboardView orgData={orgData} t={t} />}

            {currentView === 'RESERVATIONS' && (
              isFreelance
                ? <FreelanceReservationsView agencyId={userData?.defaultAgencyId} organizationId={orgData?.id} userData={userData} t={agencyT} />
                : <ReservationsView orgData={orgData} t={t} />
            )}
            {currentView === 'RENTALS' && (
              isFreelance
                ? <FreelanceRentalsView agencyId={userData?.defaultAgencyId} organizationId={orgData?.id} userData={userData} t={agencyT} />
                : <RentalsView orgData={orgData} t={t} />
            )}
            {currentView === 'TRANSACTIONS' && (
              isFreelance
                ? <FreelanceTransactionsView agencyId={userData?.defaultAgencyId} organizationId={orgData?.id} userData={userData} t={agencyT} />
                : <TransactionsView orgData={orgData} t={t} />
            )}
            {currentView === 'VEHICLES' && (
              isFreelance
                ? <FreelanceVehiclesView agencyId={userData?.defaultAgencyId} organizationId={orgData?.id} userData={userData} t={agencyT} />
                : <VehiclesView orgData={orgData} t={t} />
            )}
            {currentView === 'DRIVERS' && isFreelance && (
              <FreelanceDriversView agencyId={userData?.defaultAgencyId} organizationId={orgData?.id} userData={userData} t={agencyT} />
            )}
            {currentView === 'UPGRADE' && isFreelance && (
              <UpgradeToCompanyView />
            )}

            {currentView === 'AGENCIES' && <AgenciesView orgData={orgData} userData={userData} setCurrentView={setCurrentView} t={t} />}
            {currentView === 'ROLES' && <RolesView orgData={orgData} t={t} />}
            {currentView === 'STAFF' && <StaffView orgData={orgData} t={t} />}
            {currentView === 'CATEGORIES' && <VehicleCategoriesView orgData={orgData} t={t} />}
            {currentView === 'SUBSCRIPTION' && <SubscriptionView orgData={orgData} t={t} />}
            {currentView === 'PROFILE' && <ProfileView orgData={orgData} userData={userData} onUpdate={fetchProfile} onOpenSettings={() => setCurrentView('SETTINGS')} t={t} />}
            {currentView === 'SETTINGS' && <OrganizationSettingsView key={orgData?.id} orgData={orgData} onSaved={fetchProfile} t={t} />}
            {currentView === 'NOTIFICATIONS' && <NotificationsView orgId={orgData?.id} t={t} />}
          </div>
        </div>
      </main>
      {isAuth && <SupportChatWidget />}
    </div>
  );
}