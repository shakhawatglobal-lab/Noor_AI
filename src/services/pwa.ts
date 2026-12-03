import React, { useEffect, useState } from 'react';
import { AIAssistantModule } from './components/assistant/AIAssistantModule';
import { HomeDashboard } from './components/home/HomeDashboard';
import { NavigationShell } from './components/layout/NavigationShell';
import { SplashScreen } from './components/layout/SplashScreen';
import { ProfileModule } from './components/profile/ProfileModule';
import { QuranModule } from './components/quran/QuranModule';
import { IslamicToolsHub } from './components/tools/IslamicToolsHub';
import { StandaloneWidgetView } from './components/widgets/StandaloneWidgetView';
import { LoadingState } from './components/ui/CommonUI';
import { ErrorBoundary } from './components/ui/ErrorBoundary';
import { NoorProvider, useNoor } from './context/NoorContext';
import { getTranslations } from './i18n/translations';
import { initPwaServiceWorker } from './services/pwa';

function syncPrayerWidgetManifest(isWidget: boolean) {
  if (typeof window === 'undefined' || typeof document === 'undefined') return;

  const existingDynamicLink = document.querySelector(
    'link[data-prayer-widget-manifest="true"]'
  );
  if (existingDynamicLink) {
    existingDynamicLink.remove();
  }

  const staticManifestLink = document.querySelector(
    'link[rel="manifest"]:not([data-prayer-widget-manifest="true"])'
  ) as HTMLLinkElement | null;

  if (!isWidget) {
    if (staticManifestLink && staticManifestLink.dataset.origHref) {
      staticManifestLink.href = staticManifestLink.dataset.origHref;
    }
    return;
  }

  const widgetUrl = new URL(window.location.href);
  widgetUrl.searchParams.set('widget', 'prayer');

  const basePath = window.location.pathname.endsWith('/')
    ? window.location.pathname
    : window.location.pathname.replace(/\/[^/]*$/, '/');
  const originBase = `${window.location.origin}${basePath}`;

  const manifestData = {
    name: 'Prayer HUD',
    short_name: 'Prayer HUD',
    start_url: widgetUrl.toString(),
    scope: originBase,
    display: 'standalone',
    background_color: '#061414',
    theme_color: '#061414',
    icons: [
      {
        src: `${originBase}pwa-192x192.png`,
        sizes: '192x192',
        type: 'image/png',
      },
      {
        src: `${originBase}pwa-512x512.png`,
        sizes: '512x512',
        type: 'image/png',
      },
    ],
  };

  const blob = new Blob([JSON.stringify(manifestData)], {
    type: 'application/manifest+json',
  });
  const blobUrl = URL.createObjectURL(blob);

  if (staticManifestLink) {
    if (!staticManifestLink.dataset.origHref) {
      staticManifestLink.dataset.origHref = staticManifestLink.href;
    }
    staticManifestLink.href = blobUrl;
  } else {
    const link = document.createElement('link');
    link.rel = 'manifest';
    link.href = blobUrl;
    link.setAttribute('data-prayer-widget-manifest', 'true');
    document.head.appendChild(link);
  }
}

function NoorContent() {
  const {
    activeTab,
    loadingState,
    preferences,
    setActiveTab,
    isWidgetMode,
    exitWidgetMode,
  } = useNoor();
  const [showSplash, setShowSplash] = useState(() => !isWidgetMode);
  const t = getTranslations(preferences.language);

  useEffect(() => {
    initPwaServiceWorker();
  }, []);

  useEffect(() => {
    syncPrayerWidgetManifest(Boolean(isWidgetMode));
  }, [isWidgetMode]);

  if (isWidgetMode) {
    return (
      <StandaloneWidgetView
        onExitWidgetMode={() => exitWidgetMode()}
        onOpenPrayerSettings={() => exitWidgetMode('prayer-times')}
      />
    );
  }

  if (showSplash) {
    return <SplashScreen onFinish={() => setShowSplash(false)} />;
  }

  if (loadingState) {
    return (
      <NavigationShell>
        <LoadingState message="Initializing Noor AI sanctuary..." />
      </NavigationShell>
    );
  }

  return (
    <NavigationShell>
      {activeTab === 'home' && (
        <ErrorBoundary onReset={() => setActiveTab('home')}>
          <HomeDashboard />
        </ErrorBoundary>
      )}
      {activeTab === 'quran' && (
        <ErrorBoundary onReset={() => setActiveTab('home')}>
          <QuranModule />
        </ErrorBoundary>
      )}
      {activeTab === 'assistant' && (
        <ErrorBoundary
          title={t.assistant.crashFallbackTitle}
          description={t.assistant.crashFallbackBody}
          resetLabel={t.assistant.resetView}
          onReset={() => setActiveTab('assistant')}
        >
          <AIAssistantModule />
        </ErrorBoundary>
      )}
      {activeTab === 'tools' && (
        <ErrorBoundary onReset={() => setActiveTab('home')}>
          <IslamicToolsHub />
        </ErrorBoundary>
      )}
      {activeTab === 'profile' && (
        <ErrorBoundary onReset={() => setActiveTab('home')}>
          <ProfileModule />
        </ErrorBoundary>
      )}
    </NavigationShell>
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
