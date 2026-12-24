/* eslint-disable @typescript-eslint/no-explicit-any */
'use client';
import React, { useState, useEffect, useCallback } from 'react';
import { Footer } from '@shared-ui/components/ui/Footer';
import { authService, clearAuthSession, initAuthSessionWatcher, getStoredToken, persistAuthToken, markFirstUsageDone } from '@pwa-easy-rental/shared-services';
import { PlatformFeedbackPrompt } from '@shared-ui/components/ui/PlatformFeedbackPrompt';
import { SupportChatWidget } from '@pwa-easy-rental/shared-ui';

import { Header } from '../components/Header';
import { Sidebar } from '../components/Sidebar';
import { AuthView } from '../views/AuthView';
import { HomeView } from '../views/HomeView';
import { CatalogView } from '../views/CatalogView';
import { VehicleDetailsView } from '../views/VehicleDetailsView';
import { CLIENT_PROFILE_CHANGED_EVENT } from '../views/booking/BookingWizardModal';
import { MyBookingsView } from '../views/MyBookingsView';
import { ProfileView } from '../views/ProfileView';
import { NotificationsView } from '../views/NotificationsView';
import { LoyaltyView } from '../views/LoyaltyView';
import { ChatPanel } from '../../shared-chat/ChatPanel';

import { useClientI18n } from '../hooks/useClientI18n';
import { Loader2 } from 'lucide-react';

import { MyReservationsView } from '@/consoles/client/views/ReservationsView';

export default function ClientDashboard() {
  const[currentView, setCurrentView] = useState<string>('HOME');
  const [selectedVehicleId, setSelectedVehicleId] = useState<string | null>(null);
  const [lang, setLang] = useState<'FR' | 'EN'>('FR');
  const [darkMode, setDarkMode] = useState(false);
  const[, setDeferredPrompt] = useState<any>(null);

  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [unreadCount, setUnreadCount] = useState(0);

  const[isAuth, setIsAuth] = useState(false);
  const [isLoading, setIsLoading] = useState(true);
  const [userData, setUserData] = useState<any>(null);
  const t = useClientI18n(lang);

  const fetchProfile = useCallback(async () => {
    try {
      const res = await authService.getUserMe();
      if (res.ok && res.data) {
        setUserData(res.data);
        setIsAuth(true);
      } else {
        clearAuthSession();
        setIsAuth(false);
      }
    } catch {
      setIsAuth(false);
    } finally {
      setIsLoading(false);
    }
  },[]);

  // Profil modifié ailleurs (ex. téléphone mémorisé à la première réservation) : recharger.
  useEffect(() => {
    const onProfileChanged = () => { fetchProfile(); };
    window.addEventListener(CLIENT_PROFILE_CHANGED_EVENT, onProfileChanged);
    return () => window.removeEventListener(CLIENT_PROFILE_CHANGED_EVENT, onProfileChanged);
  }, [fetchProfile]);

  useEffect(() => {
    const handlePrompt = (e: any) => { e.preventDefault(); setDeferredPrompt(e); };
    window.addEventListener('beforeinstallprompt', handlePrompt);

    const savedTheme = localStorage.getItem('theme');
    const savedLang = localStorage.getItem('lang');
    if (savedLang === 'EN' || savedLang === 'FR') setLang(savedLang);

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
      fetchProfile();
    } else setIsLoading(false);

    const stopWatcher = initAuthSessionWatcher(() => {
      setIsAuth(false);
      setUserData(null);
      alert('Votre session a expiré. Veuillez vous reconnecter.');
    });

    return () => {
      window.removeEventListener('beforeinstallprompt', handlePrompt);
      stopWatcher();
    };
  }, [fetchProfile]);

  const toggleDarkMode = () => {
    setDarkMode(!darkMode)
    document.documentElement.classList.toggle('dark')
    localStorage.setItem('theme', !darkMode ? 'dark' : 'light');
  }

  const handleAuthAction = async (
    isSignUp: boolean,
    form: { firstname: string; lastname: string; email: string; password: string },
    mfa?: { token: string; code: string }
  ): Promise<
    | boolean
    | { mfaRequired: true; mfaToken: string; mfaChannel?: string }
    | { emailVerificationRequired: true; message: string }
    | { error: string }
  > => {
    try {
      if (mfa) {
        const mfaRes = await authService.confirmMfa(mfa.token, mfa.code);
        if (mfaRes.ok) {
          persistAuthToken(mfaRes.token);
          authService.setToken(mfaRes.token);
          await fetchProfile();
          setCurrentView('HOME');
          return true;
        }
        return { error: 'Code MFA invalide' };
      }

      if (isSignUp) {
        const regRes = await authService.registerClient(form);
        if (!regRes.ok) {
          return { error: regRes.error };
        }
        if (regRes.emailVerificationRequired) {
          return {
            emailVerificationRequired: true,
            message:
              'Inscription réussie ! Un email de vérification a été envoyé. '
              + 'Vérifiez votre boîte mail avant de vous connecter.',
          };
        }
      }

      const loginRes = await authService.login({ email: form.email, password: form.password });
      if ('mfaRequired' in loginRes && loginRes.mfaRequired) {
        return {
          mfaRequired: true,
          mfaToken: loginRes.mfaToken,
          mfaChannel: loginRes.mfaChannel,
        };
      }
      if (loginRes.ok) {
        persistAuthToken(loginRes.token);
        authService.setToken(loginRes.token);
        markFirstUsageDone();
        await fetchProfile();
        setCurrentView('HOME');
        return true;
      }
      const loginError = loginRes.error || '';
      if (
        isSignUp
        && (loginError.includes('EMAIL_NOT_VERIFIED') || loginError.toLowerCase().includes('not verified'))
      ) {
        return {
          emailVerificationRequired: true,
          message:
            'Inscription enregistrée. Un email de vérification a été envoyé — '
            + 'vérifiez votre boîte mail avant de vous connecter.',
        };
      }
      return { error: loginError || 'Connexion impossible. Verifiez email et mot de passe.' };
    } catch {
      return { error: 'Erreur reseau ou serveur indisponible.' };
    }
  };

  if (isLoading) return (
      <div className="h-screen flex items-center justify-center bg-[#f4f7fe] dark:bg-[#080b14]">
        <Loader2 className="animate-spin text-[#0528d6] size-12" />
      </div>
  );

  if (!isAuth && currentView === 'AUTH') return (
      <AuthView
        onAuth={handleAuthAction}
        onBack={() => setCurrentView('CATALOG')}
        lang={lang}
        setLang={setLang}
        darkMode={darkMode}
        toggleTheme={() => toggleDarkMode()}
      />
  );

  return (
      <div className="min-h-screen bg-[#f4f7fe] dark:bg-[#0f1323] transition-colors duration-300 font-sans flex">
        <Sidebar
          currentView={currentView}
          setCurrentView={setCurrentView}
          sidebarOpen={sidebarOpen}
          setSidebarOpen={setSidebarOpen}
          handleLogout={() => { clearAuthSession(); window.location.reload(); }}
          isAuth={isAuth}
          unreadCount={unreadCount}
          t={t}
        />

        <div className="flex-1 flex flex-col min-w-0">
          <Header
              isAuth={isAuth}
              userData={userData}
              currentView={currentView}
              setCurrentView={setCurrentView}
              toggleTheme={() => toggleDarkMode()}
              darkMode={darkMode}
              lang={lang}
              setLang={setLang}
              t={t}
              setSidebarOpen={setSidebarOpen}
              onLogout={() => { clearAuthSession(); window.location.reload(); }}
              onUnreadCountChange={setUnreadCount}
          />

          {isAuth && (
            <div className="w-full px-4 md:px-8 pt-4">
              <PlatformFeedbackPrompt feedbackUrl="https://rental.yowyob.com/feedback" />
            </div>
          )}

          <main className="flex-1 w-full px-4 md:px-8 py-6">
            {currentView === 'HOME' && <HomeView lang={lang} onSearch={() => setCurrentView('CATALOG')} setViewAll={() => setCurrentView('CATALOG')} onSelectVehicle={(id: string) => { setSelectedVehicleId(id); setCurrentView('DETAILS'); }} />}
            {currentView === 'CATALOG' && <CatalogView lang={lang} userData={userData} />}
            {currentView === 'DETAILS' && selectedVehicleId && <VehicleDetailsView vehicleId={selectedVehicleId} userData={userData} isAuth={isAuth} onBack={() => setCurrentView('CATALOG')} onAuthRequired={() => setCurrentView('AUTH')} onStartBooking={() => setCurrentView('CATALOG')} />}
            {currentView === 'MY_BOOKINGS' && <MyBookingsView lang={lang} userData={userData} onNavigateToCatalog={() => setCurrentView('CATALOG')} />}
            {currentView === 'MY_RESERVATIONS' && <MyReservationsView lang={lang} userData={userData} onNavigateToCatalog={() => setCurrentView('CATALOG')} />}
            {currentView === 'LOYALTY' && <LoyaltyView userData={userData} lang={lang} />}
            {currentView === 'PROFILE' && (
              <ProfileView
                lang={lang}
                userData={userData}
                onBack={() => setCurrentView('HOME')}
                onProfileUpdated={(updated) => setUserData(updated)}
                onLogout={() => { clearAuthSession(); window.location.reload(); }}
              />
            )}

            {currentView === 'NOTIFICATIONS' && <NotificationsView clientId={userData?.id} />}
            {currentView === 'MESSAGES' && <ChatPanel role="CLIENT" selfId={userData?.id} />}
          </main>
          <Footer t={t.footer} nav={{ features: t.footer.features }} landingBaseUrl="https://rental.yowyob.com" />
          {isAuth && <SupportChatWidget />}
        </div>
      </div>
  );
}
