import React, { lazy, Suspense, useCallback, useEffect, useState } from 'react';
import { HomeDashboard } from './components/home/HomeDashboard';
import { NavigationShell } from './components/layout/NavigationShell';
import { SplashScreen } from './components/layout/SplashScreen';
import { NotificationOnboardingModal } from './components/notifications/NotificationOnboardingModal';
import { FeatureWalkthroughBanner } from './components/updates/FeatureWalkthroughBanner';
import { AppUpdateDialog } from './components/updates/AppUpdateDialog';
import { WhatsNewModal } from './components/updates/WhatsNewModal';
import { WidgetPromoModal } from './components/widgets/WidgetPromoModal';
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
  const {
    activeTab,
    activeTool,
    loadingState,
    preferences,
    setActiveTab,
    openTool,
    authUser,
    adminPanelOpen,
    appConfig,
  } = useNoor();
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

  // Sync browser / Android WebView status bar theme-color with active app theme, dark mode & Reels
  useEffect(() => {
    const isReelsView = activeTab === 'tools' && activeTool === 'reels';
    const isDark = preferences.theme === 'dark';
    const isPremium3D = preferences.appTheme === 'premium-3d';
    const color = isReelsView
      ? '#030811'
      : isDark
        ? isPremium3D
          ? '#050E21'
          : '#071022'
        : isPremium3D
          ? '#E8F4FD'
          : '#F3F8FD';
    let meta = document.querySelector<HTMLMetaElement>('meta[name="theme-color"]');
    if (!meta) {
      meta = document.createElement('meta');
      meta.name = 'theme-color';
      document.head.appendChild(meta);
    }
    meta.content = color;
  }, [preferences.theme, preferences.appTheme, activeTab, activeTool]);

  // Android hardware/gesture Back button bridge (called from MainActivity.kt)
  useEffect(() => {
    const w = window as Window & { __qalbHandleBack?: () => boolean };
    w.__qalbHandleBack = () => {
      const backEvent = new CustomEvent('qalb:back', { cancelable: true });
      const notCancelled = window.dispatchEvent(backEvent);
      if (!notCancelled) return true;
      if (activeTab === 'tools' && activeTool !== 'overview') {
        openTool('overview');
        return true;
      }
      if (activeTab !== 'home') {
        setActiveTab('home');
        return true;
      }
      return false;
    };
    return () => {
      delete w.__qalbHandleBack;
    };
  }, [activeTab, activeTool, openTool, setActiveTab]);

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
        <div
          key={activeTab}
          className={
            activeTab === 'assistant' || (activeTab === 'tools' && activeTool === 'reels')
              ? 'qalb-screen-enter flex-1 min-h-0 w-full flex flex-col'
              : 'qalb-screen-enter'
          }
        >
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
        </div>
        <NotificationOnboardingModal />
        <WhatsNewModal />
        <AppUpdateDialog />
        <WidgetPromoModal />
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
  return (
    <ErrorBoundary>
      <NoorProvider>
        <NoorContent />
      </NoorProvider>
    </ErrorBoundary>
  );
}
