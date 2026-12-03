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
import { initPwaServiceWorker, syncPrayerWidgetManifest } from './services/pwa';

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
