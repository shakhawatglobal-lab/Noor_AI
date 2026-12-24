import React, { lazy, Suspense, useCallback, useEffect, useState } from 'react';
import { HomeDashboard } from './components/home/HomeDashboard';
import { NavigationShell } from './components/layout/NavigationShell';
import { SplashScreen } from './components/layout/SplashScreen';
import { NotificationOnboardingModal } from './components/notifications/NotificationOnboardingModal';
import { FeatureWalkthroughBanner } from './components/updates/FeatureWalkthroughBanner';
import { AppUpdateDialog } from './components/updates/AppUpdateDialog';
import { WhatsNewModal } from './components/updates/WhatsNewModal';
import { LoadingState } from './components/ui/CommonUI';
import { ErrorBoundary } from './components/ui/ErrorBoundary';
import { NoorProvider, useNoor } from './context/NoorContext';
import { getTranslations } from './i18n/translations';
import { initPwaServiceWorker } from './services/pwa';
import {
  isInstallRouteActive,
  navigateToMainApp,
  ROUTE_CHANGE_EVENT,
} from './utils/installRoute';

const QuranModule = lazy(() =>
  import('./components/quran/QuranModule').then((m) => ({ default: m.QuranModule }))
);
const AIAssistantModule = lazy(() =>
  import('./components/assistant/AIAssistantModule').then((m) => ({
    default: m.AIAssistantModule,
  }))
);
const IslamicToolsHub = lazy(() =>
  import('./components/tools/IslamicToolsHub').then((m) => ({
    default: m.IslamicToolsHub,
  }))
);
const ProfileModule = lazy(() =>
  import('./components/profile/ProfileModule').then((m) => ({
    default: m.ProfileModule,
  }))
);
const SettingsModule = lazy(() =>
  import('./components/settings/SettingsModule').then((m) => ({
    default: m.SettingsModule,
  }))
);
const AdminControlPanel = lazy(() =>
  import('./components/admin/AdminControlPanel').then((m) => ({
    default: m.AdminControlPanel,
  }))
);
const InstallCenterPage = lazy(() =>
  import('./components/install/InstallCenterPage').then((m) => ({
    default: m.InstallCenterPage,
  }))
);

function NoorContent() {
  const { activeTab, loadingState, preferences, setActiveTab, authUser, adminPanelOpen, appConfig } =
    useNoor();
  const [isInstallRoute, setIsInstallRoute] = useState<boolean>(() =>
    isInstallRouteActive()
  );
  const [showSplash, setShowSplash] = useState<boolean>(
    () => !isInstallRouteActive()
  );
  const handleSplashFinish = useCallback(() => {
    setShowSplash(false);
  }, []);
  const t = getTranslations(preferences.language);

  useEffect(() => {
    initPwaServiceWorker();
  }, []);

  useEffect(() => {
    const syncRoute = () => {
      const nextIsInstall = isInstallRouteActive();
      setIsInstallRoute(nextIsInstall);
      if (nextIsInstall) {
        setShowSplash(false);
      }
    };
    window.addEventListener('popstate', syncRoute);
    window.addEventListener(ROUTE_CHANGE_EVENT, syncRoute);
    return () => {
      window.removeEventListener('popstate', syncRoute);
      window.removeEventListener(ROUTE_CHANGE_EVENT, syncRoute);
    };
  }, []);

  useEffect(() => {
    const onGesture = (e: Event) => {
      if (
        e.target instanceof Element &&
        e.target.closest('[data-allow-pinch-zoom="true"], .pdf-reader-stage')
      ) {
        return;
      }
      e.preventDefault();
    };

    document.addEventListener('gesturestart', onGesture, { passive: false });
    document.addEventListener('gesturechange', onGesture, { passive: false });
    document.addEventListener('gestureend', onGesture, { passive: false });

    return () => {
      document.removeEventListener('gesturestart', onGesture);
      document.removeEventListener('gesturechange', onGesture);
      document.removeEventListener('gestureend', onGesture);
    };
  }, []);

  if (isInstallRoute) {
    return (
      <ErrorBoundary onReset={() => navigateToMainApp()}>
        <Suspense fallback={<LoadingState message="Loading installation center..." />}>
          <InstallCenterPage />
        </Suspense>
      </ErrorBoundary>
    );
  }

  if (showSplash) {
    return <SplashScreen onFinish={handleSplashFinish} />;
  }

  if (loadingState) {
    return (
      <NavigationShell>
        <LoadingState message={`Initializing ${appConfig.branding.appName || 'QALB'} sanctuary...`} />
      </NavigationShell>
    );
  }

  return (
    <>
      <NavigationShell>
        {activeTab === 'home' && (
          <ErrorBoundary onReset={() => setActiveTab('home')}>
            <HomeDashboard />
          </ErrorBoundary>
        )}
        {activeTab === 'quran' && (
          <ErrorBoundary onReset={() => setActiveTab('home')}>
            <Suspense fallback={<LoadingState message="Opening Quran..." />}>
              <QuranModule />
            </Suspense>
          </ErrorBoundary>
        )}
        {activeTab === 'assistant' && (
          <ErrorBoundary
            title={t.assistant.crashFallbackTitle}
            description={t.assistant.crashFallbackBody}
            resetLabel={t.assistant.resetView}
            onReset={() => setActiveTab('assistant')}
          >
            <Suspense fallback={<LoadingState message="Opening AI Scholar..." />}>
              <AIAssistantModule />
            </Suspense>
          </ErrorBoundary>
        )}
        {activeTab === 'tools' && (
          <ErrorBoundary onReset={() => setActiveTab('home')}>
            <Suspense fallback={<LoadingState message="Opening tools..." />}>
              <IslamicToolsHub />
            </Suspense>
          </ErrorBoundary>
        )}
        {activeTab === 'profile' && (
          <ErrorBoundary onReset={() => setActiveTab('home')}>
            <Suspense fallback={<LoadingState message="Opening profile..." />}>
              <ProfileModule />
            </Suspense>
          </ErrorBoundary>
        )}
        {activeTab === 'settings' && (
          <ErrorBoundary onReset={() => setActiveTab('home')}>
            <Suspense fallback={<LoadingState message="Opening settings..." />}>
              <SettingsModule />
            </Suspense>
          </ErrorBoundary>
        )}
        <NotificationOnboardingModal />
        <WhatsNewModal />
        <AppUpdateDialog />
        <FeatureWalkthroughBanner />
      </NavigationShell>
      {adminPanelOpen && authUser?.isAdmin && (
        <Suspense fallback={<LoadingState message="Opening admin panel..." />}>
          <AdminControlPanel />
        </Suspense>
      )}
    </>
  );
}

export default function App() {
  const [gmpQuotaExceeded, setGmpQuotaExceeded] = useState(false);

  useEffect(() => {
    const onQuotaExceeded = () => setGmpQuotaExceeded(true);
    window.addEventListener('gmp-quota-exceeded', onQuotaExceeded);
    return () => window.removeEventListener('gmp-quota-exceeded', onQuotaExceeded);
  }, []);

  return (
    <ErrorBoundary>
      {gmpQuotaExceeded && (
        <div className="bg-amber-50 border-b border-amber-200 text-amber-900 px-4 py-2.5 text-xs md:text-sm text-center sticky top-0 z-50 shadow-sm">
          <span>
            Google Maps Platform quota reached. If you are the app owner, visit{' '}
            <a
              href="https://developers.google.com/maps/ai/ai-studio?utm_campaign=gmp_mcp_codeassist_v1_aistudio#quota_exceeded_errors"
              target="_blank"
              rel="noopener noreferrer"
              className="underline font-semibold text-amber-950 hover:text-amber-800"
            >
              maps developer site
            </a>{' '}
            for instructions to update your account.
          </span>
        </div>
      )}
      <NoorProvider>
        <NoorContent />
      </NoorProvider>
    </ErrorBoundary>
  );
}
