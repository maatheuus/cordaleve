import React, { useEffect } from 'react';
import { useNavigationStore } from './application/stores/useNavigationStore';
import { useWorkoutHistoryStore } from './application/stores/useWorkoutHistoryStore';
import { AppHeader } from './presentation/components/layout/AppHeader';
import { MobileTabBar } from './presentation/components/layout/MobileTabBar';
import { OfflineBanner } from './presentation/components/layout/OfflineBanner';
import { CalibrationView } from './presentation/features/calibration/CalibrationView';
import { HistoryView } from './presentation/features/history/HistoryView';
import { HomeView } from './presentation/features/home/HomeView';
import { SettingsView } from './presentation/features/settings/SettingsView';
import { SummaryView } from './presentation/features/summary/SummaryView';
import { WorkoutView } from './presentation/features/workout/WorkoutView';

export default function App() {
  const hydrateSessions = useWorkoutHistoryStore((s) => s.hydrateSessions);
  const screen = useNavigationStore((s) => s.screen);
  const tab = useNavigationStore((s) => s.tab);
  const activeSummary = useNavigationStore((s) => s.activeSummary);

  useEffect(() => {
    void hydrateSessions();
  }, [hydrateSessions]);

  if (screen === 'calibrate') {
    return <CalibrationView />;
  }

  if (screen === 'workout') {
    return <WorkoutView />;
  }

  if (screen === 'summary' && activeSummary) {
    return <SummaryView />;
  }

  return (
    <div className="min-h-[100dvh] bg-[var(--bg)] text-[var(--text)] flex flex-col">
      <AppHeader />

      <main className="flex-1 mx-auto w-full max-w-5xl px-4 sm:px-6 pt-6 sm:pt-8">
        <OfflineBanner />
        {tab === 'home' ? <HomeView /> : null}
        {tab === 'history' ? <HistoryView /> : null}
        {tab === 'settings' ? <SettingsView /> : null}
      </main>

      <MobileTabBar />
    </div>
  );
}
