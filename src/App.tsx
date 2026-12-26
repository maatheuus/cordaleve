import React, { useEffect } from 'react';
import { useNavigationStore } from './application/stores/useNavigationStore';
import { useWorkoutHistoryStore } from './application/stores/useWorkoutHistoryStore';
import { AppHeader } from './presentation/components/layout/AppHeader';
import { BreadcrumbBar } from './presentation/components/layout/BreadcrumbBar';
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
  const route = useNavigationStore((s) => s.route);
  const syncFromPopState = useNavigationStore((s) => s.syncFromPopState);

  useEffect(() => {
    void hydrateSessions();
  }, [hydrateSessions]);

  useEffect(() => {
    const onPopState = () => {
      syncFromPopState();
    };
    window.addEventListener('popstate', onPopState);
    return () => window.removeEventListener('popstate', onPopState);
  }, [syncFromPopState]);

  if (route.kind === 'workout') {
    return <WorkoutView />;
  }

  return (
    <div className="min-h-[100dvh] bg-[var(--bg)] text-[var(--text)] flex flex-col">
      <AppHeader />

      <main className="flex-1 mx-auto w-full max-w-5xl px-4 sm:px-6 pt-5 sm:pt-7">
        <OfflineBanner />
        <BreadcrumbBar />

        {route.kind === 'home' ? <HomeView /> : null}
        {route.kind === 'history' ? <HistoryView /> : null}
        {route.kind === 'settings' ? <SettingsView /> : null}
        {route.kind === 'calibrate' ? <CalibrationView /> : null}
        {route.kind === 'summary' ? <SummaryView /> : null}
      </main>

      <MobileTabBar />
    </div>
  );
}
