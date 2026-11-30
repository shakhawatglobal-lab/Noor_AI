import React from 'react';
import { AIAssistantModule } from './components/assistant/AIAssistantModule';
import { HomeDashboard } from './components/home/HomeDashboard';
import { NavigationShell } from './components/layout/NavigationShell';
import { ProfileModule } from './components/profile/ProfileModule';
import { QuranModule } from './components/quran/QuranModule';
import { IslamicToolsHub } from './components/tools/IslamicToolsHub';
import { ErrorState, LoadingState } from './components/ui/CommonUI';
import { NoorProvider, useNoor } from './context/NoorContext';

function NoorContent() {
  const { activeTab, loadingState, stateError } = useNoor();

  if (loadingState) {
    return (
      <NavigationShell>
        <LoadingState message="Preparing Noor AI sanctuary..." />
      </NavigationShell>
    );
  }

  if (stateError) {
    return (
      <NavigationShell>
        <ErrorState
          message={stateError}
          onRetry={() => window.location.reload()}
        />
      </NavigationShell>
    );
  }

  return (
    <NavigationShell>
      {activeTab === 'home' && <HomeDashboard />}
      {activeTab === 'quran' && <QuranModule />}
      {activeTab === 'assistant' && <AIAssistantModule />}
      {activeTab === 'tools' && <IslamicToolsHub />}
      {activeTab === 'profile' && <ProfileModule />}
    </NavigationShell>
  );
}

export default function App() {
  return (
    <NoorProvider>
      <NoorContent />
    </NoorProvider>
  );
}
