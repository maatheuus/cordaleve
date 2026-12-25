import React, { useCallback, useEffect, useState } from 'react';
import { History, Home, Moon, Sliders, Sun, WifiOff } from 'lucide-react';
import { CalibrationView } from './components/CalibrationView';
import { HistoryView } from './components/HistoryView';
import { HomeView } from './components/HomeView';
import { PWAInstallButton } from './components/PWAInstallButton';
import { SettingsView } from './components/SettingsView';
import { SummaryView } from './components/SummaryView';
import { WorkoutView } from './components/WorkoutView';
import { useOnlineStatus } from './hooks/useOnlineStatus';
import {
  applyThemeToDocument,
  clearAllSessions,
  clearCheckpoint,
  deleteSession,
  loadCheckpoint,
  loadSessions,
  loadSettings,
  saveSession,
  saveSettings,
} from './lib/storage';
import {
  ActiveCheckpoint,
  AppScreen,
  AppSettings,
  AppTab,
  CalibrationData,
  CameraFacing,
  DetectionMode,
  ThemeMode,
  WorkoutPlan,
  WorkoutSession,
} from './types/workout';

export default function App() {
  const [settings, setSettings] = useState<AppSettings>(() => loadSettings());
  const [sessions, setSessions] = useState<WorkoutSession[]>([]);
  const [checkpoint, setCheckpoint] = useState<ActiveCheckpoint | null>(() => loadCheckpoint());
  const [tab, setTab] = useState<AppTab>('home');
  const [screen, setScreen] = useState<AppScreen>('main');
  const [calibrateMode, setCalibrateMode] = useState<DetectionMode>(() => loadSettings().mode);
  const [activeSummary, setActiveSummary] = useState<{
    session: WorkoutSession;
    isNew: boolean;
  } | null>(null);
  const [resumeTarget, setResumeTarget] = useState<ActiveCheckpoint | null>(null);

  const isOnline = useOnlineStatus();

  useEffect(() => {
    applyThemeToDocument(settings.theme);
    saveSettings(settings);
  }, [settings]);

  useEffect(() => {
    void loadSessions().then(setSessions);
  }, []);

  const updateSettings = useCallback((patch: Partial<AppSettings>) => {
    setSettings((prev) => ({ ...prev, ...patch }));
  }, []);

  const handleThemeToggle = useCallback(() => {
    setSettings((prev) => ({
      ...prev,
      theme: prev.theme === 'dark' ? 'light' : 'dark',
    }));
  }, []);

  const handleThemeChange = useCallback((theme: ThemeMode) => {
    updateSettings({ theme });
  }, [updateSettings]);

  const handleModeChange = useCallback(
    (mode: DetectionMode) => {
      updateSettings({ mode });
    },
    [updateSettings]
  );

  const handleToggleSound = useCallback(() => {
    setSettings((prev) => ({ ...prev, soundEnabled: !prev.soundEnabled }));
  }, []);

  const handleToggleVoice = useCallback(() => {
    setSettings((prev) => ({ ...prev, voiceEnabled: !prev.voiceEnabled }));
  }, []);

  const handleToggleHandGestures = useCallback(() => {
    setSettings((prev) => ({ ...prev, handGesturesEnabled: !prev.handGesturesEnabled }));
  }, []);

  const handleToggleDiagnosticsDefault = useCallback(() => {
    setSettings((prev) => ({
      ...prev,
      showDiagnosticsDefault: !prev.showDiagnosticsDefault,
    }));
  }, []);

  const handleCameraFacingChange = useCallback(
    (cameraFacing: CameraFacing) => {
      updateSettings({ cameraFacing });
    },
    [updateSettings]
  );

  const handlePocketCountdownChange = useCallback(
    (pocketCountdownSec: number) => {
      updateSettings({ pocketCountdownSec });
    },
    [updateSettings]
  );

  const handlePlanChange = useCallback(
    (plan: WorkoutPlan) => {
      updateSettings({ plan });
    },
    [updateSettings]
  );

  const handleStartWorkout = useCallback(() => {
    setResumeTarget(null);
    setScreen('workout');
  }, []);

  const handleResumeCheckpoint = useCallback(() => {
    if (!checkpoint) return;
    setSettings((prev) => ({ ...prev, mode: checkpoint.mode }));
    setResumeTarget(checkpoint);
    setScreen('workout');
  }, [checkpoint]);

  const handleDiscardCheckpoint = useCallback(() => {
    clearCheckpoint();
    setCheckpoint(null);
  }, []);

  const handleOpenCalibrate = useCallback(
    (mode?: DetectionMode) => {
      setCalibrateMode(mode ?? settings.mode);
      setScreen('calibrate');
    },
    [settings.mode]
  );

  const handleCalibrationComplete = useCallback(
    (mode: DetectionMode, data: CalibrationData) => {
      setSettings((prev) => ({
        ...prev,
        mode,
        calibration: {
          ...prev.calibration,
          [mode]: data,
        },
      }));
      setScreen('main');
    },
    []
  );

  const handleClearCalibration = useCallback((mode: DetectionMode) => {
    setSettings((prev) => {
      const nextCal = { ...prev.calibration };
      delete nextCal[mode];
      return { ...prev, calibration: nextCal };
    });
  }, []);

  const handleFinishWorkout = useCallback(async (session: WorkoutSession) => {
    setCheckpoint(null);
    setResumeTarget(null);
    if (session.activeMs > 0 || session.estimatedJumps > 0) {
      await saveSession(session);
      setSessions((prev) => [session, ...prev.filter((s) => s.id !== session.id)]);
      setActiveSummary({ session, isNew: true });
      setScreen('summary');
    } else {
      setScreen('main');
    }
  }, []);

  const handleSaveNote = useCallback(
    async (sessionId: string, note: string) => {
      const target = sessions.find((s) => s.id === sessionId);
      if (!target) return;
      const updated = { ...target, note };
      await saveSession(updated);
      setSessions((prev) => prev.map((s) => (s.id === sessionId ? updated : s)));
      if (activeSummary?.session.id === sessionId) {
        setActiveSummary({ ...activeSummary, session: updated });
      }
    },
    [activeSummary, sessions]
  );

  const handleDeleteSession = useCallback(async (sessionId: string) => {
    await deleteSession(sessionId);
    setSessions((prev) => prev.filter((s) => s.id !== sessionId));
    setActiveSummary(null);
    setScreen('main');
  }, []);

  const handleClearAll = useCallback(async () => {
    await clearAllSessions();
    setSessions([]);
  }, []);

  const handleSelectSession = useCallback((session: WorkoutSession) => {
    setActiveSummary({ session, isNew: false });
    setScreen('summary');
  }, []);

  if (screen === 'calibrate') {
    return (
      <CalibrationView
        mode={calibrateMode}
        cameraFacing={settings.cameraFacing}
        soundEnabled={settings.soundEnabled}
        onComplete={handleCalibrationComplete}
        onCancel={() => setScreen('main')}
        onSwitchMode={(m) => {
          setCalibrateMode(m);
          handleModeChange(m);
        }}
        onSwitchCameraFacing={handleCameraFacingChange}
      />
    );
  }

  if (screen === 'workout') {
    return (
      <WorkoutView
        settings={settings}
        resumeCheckpoint={resumeTarget}
        onToggleSound={handleToggleSound}
        onToggleVoice={handleToggleVoice}
        onToggleHandGestures={handleToggleHandGestures}
        onSwitchMode={handleModeChange}
        onSwitchCameraFacing={handleCameraFacingChange}
        onFinish={(s) => void handleFinishWorkout(s)}
        onAbort={() => {
          setResumeTarget(null);
          setScreen('main');
        }}
      />
    );
  }

  if (screen === 'summary' && activeSummary) {
    return (
      <SummaryView
        session={activeSummary.session}
        isNewSession={activeSummary.isNew}
        onSaveNote={(id, note) => void handleSaveNote(id, note)}
        onDone={() => {
          setActiveSummary(null);
          setScreen('main');
        }}
        onDelete={(id) => void handleDeleteSession(id)}
      />
    );
  }

  return (
    <div className="min-h-[100dvh] bg-[var(--bg)] text-[var(--text)] flex flex-col">
      {/* Clean 3-zone top bar */}
      <header className="sticky top-0 z-30 border-b border-[var(--border)] bg-[var(--bg)]/90 backdrop-blur-md pt-safe">
        <div className="mx-auto flex h-14 max-w-5xl items-center justify-between gap-8 px-4 sm:px-6">
          <button
            type="button"
            onClick={() => setTab('home')}
            className="font-display text-xl font-bold tracking-tight text-[var(--text)] whitespace-nowrap shrink-0 cursor-pointer"
          >
            CordaLeve
          </button>

          <nav className="hidden sm:flex items-center gap-6" aria-label="Navegação principal">
            {(
              [
                { id: 'home', label: 'Início' },
                { id: 'history', label: 'Histórico' },
                { id: 'settings', label: 'Ajustes' },
              ] as const
            ).map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => setTab(item.id)}
                className={`text-sm font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  tab === item.id
                    ? 'text-[var(--text)] underline decoration-[var(--accent)] decoration-2 underline-offset-8'
                    : 'text-[var(--text-muted)] hover:text-[var(--text)]'
                }`}
              >
                {item.label}
              </button>
            ))}
          </nav>

          <div className="flex items-center gap-2 shrink-0">
            <div className="hidden md:block">
              <PWAInstallButton compact />
            </div>
            <button
              type="button"
              onClick={handleThemeToggle}
              className="inline-flex min-h-[44px] min-w-[44px] items-center justify-center rounded-xl text-[var(--text-muted)] hover:bg-[var(--surface-subtle)] hover:text-[var(--text)] transition-colors cursor-pointer"
              aria-label={settings.theme === 'dark' ? 'Ativar tema claro' : 'Ativar tema escuro OLED'}
            >
              {settings.theme === 'dark' ? (
                <Sun className="h-5 w-5" />
              ) : (
                <Moon className="h-5 w-5" />
              )}
            </button>
          </div>
        </div>
      </header>

      <main className="flex-1 mx-auto w-full max-w-5xl px-4 sm:px-6 pt-6 sm:pt-8">
        {!isOnline && (
          <div className="mb-5 flex items-center gap-2 rounded-xl border border-[var(--paused)]/40 bg-[var(--paused-soft)] px-4 py-2.5 text-xs font-medium text-[var(--text)]">
            <WifiOff className="h-4 w-4 shrink-0 text-[var(--paused)]" />
            <span>Sem conexão — o app segue funcionando e salvando tudo no aparelho.</span>
          </div>
        )}

        {tab === 'home' && (
          <HomeView
            settings={settings}
            sessions={sessions}
            checkpoint={checkpoint}
            onModeChange={handleModeChange}
            onCameraFacingChange={handleCameraFacingChange}
            onPlanChange={handlePlanChange}
            onToggleSound={handleToggleSound}
            onToggleVoice={handleToggleVoice}
            onToggleHandGestures={handleToggleHandGestures}
            onStartWorkout={handleStartWorkout}
            onOpenCalibrate={() => handleOpenCalibrate(settings.mode)}
            onResumeCheckpoint={handleResumeCheckpoint}
            onDiscardCheckpoint={handleDiscardCheckpoint}
            onOpenHistory={() => setTab('history')}
            onSelectSession={handleSelectSession}
          />
        )}

        {tab === 'history' && (
          <HistoryView
            sessions={sessions}
            onSelectSession={handleSelectSession}
            onStartWorkout={handleStartWorkout}
          />
        )}

        {tab === 'settings' && (
          <SettingsView
            settings={settings}
            sessions={sessions}
            onThemeChange={handleThemeChange}
            onCameraFacingChange={handleCameraFacingChange}
            onPocketCountdownChange={handlePocketCountdownChange}
            onSensitivityChange={(sensitivity) => updateSettings({ sensitivity })}
            onToggleSound={handleToggleSound}
            onToggleVoice={handleToggleVoice}
            onToggleHandGestures={handleToggleHandGestures}
            onToggleDiagnosticsDefault={handleToggleDiagnosticsDefault}
            onOpenCalibrate={handleOpenCalibrate}
            onClearCalibration={handleClearCalibration}
            onClearAllData={() => void handleClearAll()}
          />
        )}
      </main>

      {/* Mobile bottom thumb tab bar */}
      <nav
        aria-label="Menu inferior"
        className="sm:hidden fixed bottom-0 left-0 right-0 z-30 border-t border-[var(--border)] bg-[var(--bg)]/95 backdrop-blur-md pb-safe"
      >
        <div className="grid grid-cols-3 h-14 items-center">
          {(
            [
              { id: 'home', label: 'Início', Icon: Home },
              { id: 'history', label: 'Histórico', Icon: History },
              { id: 'settings', label: 'Ajustes', Icon: Sliders },
            ] as const
          ).map(({ id, label, Icon }) => {
            const active = tab === id;
            return (
              <button
                key={id}
                type="button"
                onClick={() => setTab(id)}
                className={`flex min-h-[44px] flex-col items-center justify-center gap-0.5 text-[11px] font-medium transition-colors cursor-pointer ${
                  active ? 'text-[var(--accent)]' : 'text-[var(--text-muted)]'
                }`}
              >
                <Icon className="h-5 w-5" strokeWidth={active ? 2.4 : 1.8} />
                <span>{label}</span>
              </button>
            );
          })}
        </div>
      </nav>
    </div>
  );
}
