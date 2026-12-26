import React, { useCallback, useState } from 'react';
import { Lock } from 'lucide-react';
import { useCadencePacer } from '../../../application/hooks/useCadencePacer';
import { useWorkoutOrchestrator } from '../../../application/hooks/useWorkoutOrchestrator';
import {
  resolveResumeCheckpoint,
  useNavigationStore,
} from '../../../application/stores/useNavigationStore';
import { useSettingsStore } from '../../../application/stores/useSettingsStore';
import { useWorkoutHistoryStore } from '../../../application/stores/useWorkoutHistoryStore';
import { WorkoutSession } from '../../../domain/workout/entities/WorkoutSession';
import { DiagnosticsPanel } from '../../components/shared/DiagnosticsPanel';
import { HoldToStopButton } from '../../components/shared/HoldToStopButton';
import { useWakeLock } from '../../hooks/useWakeLock';
import { GestureStatusBanner } from './GestureStatusBanner';
import { PocketTouchLockOverlay } from './PocketTouchLockOverlay';
import { SensorErrorState } from './SensorErrorState';
import { WorkoutClockDisplay } from './WorkoutClockDisplay';
import { WorkoutMetricsRow } from './WorkoutMetricsRow';
import { WorkoutTopBar } from './WorkoutTopBar';

export const WorkoutView: React.FC = () => {
  const settings = useSettingsStore((s) => s.settings);
  const setMode = useSettingsStore((s) => s.setMode);

  const route = useNavigationStore((s) => s.route);
  const goBackOrParent = useNavigationStore((s) => s.goBackOrParent);
  const abortWorkout = useNavigationStore((s) => s.abortWorkout);
  const openSessionSummary = useNavigationStore((s) => s.openSessionSummary);

  const resumeCheckpoint = resolveResumeCheckpoint(route);

  const persistCheckpoint = useWorkoutHistoryStore((s) => s.persistCheckpoint);
  const recordCompletedSession = useWorkoutHistoryStore((s) => s.recordCompletedSession);

  const [showPreview, setShowPreview] = useState(false);
  const [showDiagnostics, setShowDiagnostics] = useState(settings.showDiagnosticsDefault);
  const [isScreenLocked, setIsScreenLocked] = useState(false);

  const handleFinishSession = useCallback(
    async (session: WorkoutSession) => {
      const wasSaved = await recordCompletedSession(session);
      if (wasSaved) {
        openSessionSummary(session, { isNew: true, origin: 'home', replace: true });
      } else {
        abortWorkout();
      }
    },
    [abortWorkout, openSessionSummary, recordCompletedSession]
  );

  const {
    mode,
    plan,
    snap,
    countdownLeft,
    skipCountdown,
    sensorState,
    sensorError,
    hiitState,
    goalReached,
    goalProgress,
    hiitWorkRemainingMs,
    hiitRoundProgress,
    gestureLock,
    videoRef,
    canvasRef,
    finishWorkout,
  } = useWorkoutOrchestrator({
    settings,
    resumeCheckpoint,
    onPersistCheckpoint: persistCheckpoint,
    onFinishWorkout: (session) => void handleFinishSession(session),
  });

  useCadencePacer({
    bpm: settings.pacerBpm,
    active:
      sensorState === 'ready' &&
      countdownLeft === 0 &&
      !snap.manualHold &&
      hiitState.phase === 'work',
    soundEnabled: settings.soundEnabled,
  });

  const wakeLockStatus = useWakeLock(sensorState === 'ready' || countdownLeft > 0);

  const motionHint =
    countdownLeft > 0
      ? 'A detecção começa automaticamente ao fim da contagem.'
      : snap.manualHold
        ? 'Mostre a mão aberta por 1,5 s ou toque em Destravar.'
        : snap.motionStatus === 'shake'
          ? 'Câmera tremendo — ignore até estabilizar'
          : snap.motionStatus === 'drift'
            ? 'Movimento lateral detectado (caminhada ignorada)'
            : plan.type === 'hiit' && hiitState.phase === 'rest'
              ? 'Respire fundo. Próximo round avisa com bipe e voz.'
              : snap.state === 'idle'
                ? mode === 'camera'
                  ? 'Comece a pular para disparar o cronômetro'
                  : 'Comece a pular para iniciar a contagem'
                : snap.state === 'paused'
                  ? 'Volte em menos de 2,5 s para manter a série'
                  : null;

  return (
    <div className="fixed inset-0 z-50 bg-[var(--bg)] text-[var(--text)] flex flex-col justify-between px-5 pt-safe pb-6 select-none overflow-y-auto">
      <canvas ref={canvasRef} className="hidden" aria-hidden="true" />

      {isScreenLocked ? (
        <PocketTouchLockOverlay
          activeMs={snap.activeMs}
          estimatedJumps={snap.estimatedJumps}
          onUnlock={() => setIsScreenLocked(false)}
        />
      ) : null}

      <WorkoutTopBar
        mode={mode}
        sensorState={sensorState}
        wakeLockStatus={wakeLockStatus}
        showPreview={showPreview}
        showDiagnostics={showDiagnostics}
        canQuickExit={snap.activeMs === 0 && snap.estimatedJumps === 0}
        onQuickExit={goBackOrParent}
        onTogglePreview={() => setShowPreview((v) => !v)}
        onToggleDiagnostics={() => setShowDiagnostics((v) => !v)}
        onLockScreen={() => setIsScreenLocked(true)}
      />

      <div
        className={
          mode === 'camera' && showPreview && sensorState === 'ready' && !isScreenLocked
            ? 'fixed top-16 right-5 z-10 w-24 h-20 rounded-xl overflow-hidden border border-[var(--border)] bg-black'
            : 'fixed w-px h-px opacity-0 pointer-events-none overflow-hidden'
        }
      >
        <video
          ref={videoRef}
          playsInline
          muted
          autoPlay
          className={`w-full h-full object-cover ${
            settings.cameraFacing === 'user' ? '-scale-x-100' : ''
          }`}
        />
      </div>

      <main className="flex-1 flex flex-col items-center justify-center text-center gap-5 py-4">
        {sensorState === 'error' && countdownLeft === 0 ? (
          <SensorErrorState
            mode={mode}
            errorMessage={sensorError}
            onSwitchMode={() => setMode(mode === 'camera' ? 'pocket' : 'camera')}
            onAbort={abortWorkout}
          />
        ) : (
          <>
            <WorkoutClockDisplay
              countdownLeft={countdownLeft}
              sensorState={sensorState}
              snap={snap}
              plan={plan}
              hiitState={hiitState}
              hiitWorkRemainingMs={hiitWorkRemainingMs}
              hiitRoundProgress={hiitRoundProgress}
              goalReached={goalReached}
              goalProgress={goalProgress}
            />

            {countdownLeft === 0 ? (
              <>
                <WorkoutMetricsRow snap={snap} />

                <GestureStatusBanner
                  enabled={mode === 'camera' && settings.handGesturesEnabled}
                  manualHold={snap.manualHold}
                  gestureStatus={gestureLock.gestureStatus}
                  gestureError={gestureLock.gestureError}
                  gestureHoldProgress={gestureLock.gestureHoldProgress}
                  pendingGestureAction={gestureLock.pendingGestureAction}
                  onManualUnlock={gestureLock.unlockManually}
                />

                {showDiagnostics ? (
                  <DiagnosticsPanel diagnostics={snap.diagnostics} mode={mode} />
                ) : (
                  <div className="w-48 h-1.5 rounded-full bg-[var(--surface-subtle)] overflow-hidden">
                    <div
                      className={`h-full origin-left transition-transform duration-75 ${
                        snap.manualHold
                          ? 'bg-[var(--paused)]'
                          : snap.state === 'jumping'
                            ? 'bg-[var(--active)]'
                            : 'bg-[var(--accent)]'
                      }`}
                      style={{ transform: `scaleX(${Math.max(0.04, snap.lastSignalLevel)})` }}
                    />
                  </div>
                )}

                {mode === 'pocket' ? (
                  <button
                    type="button"
                    onClick={() => setIsScreenLocked(true)}
                    className="inline-flex min-h-[38px] items-center gap-1.5 rounded-xl border border-[var(--border)] bg-[var(--surface)] px-3.5 text-xs font-medium text-[var(--text-muted)] hover:text-[var(--text)] cursor-pointer"
                  >
                    <Lock className="h-3.5 w-3.5" />
                    <span>Travar tela OLED no bolso</span>
                  </button>
                ) : null}
              </>
            ) : null}

            {motionHint ? (
              <p className="text-xs text-[var(--text-muted)] max-w-xs leading-relaxed">
                {motionHint}
              </p>
            ) : null}

            {wakeLockStatus === 'denied' || wakeLockStatus === 'unsupported' ? (
              <p className="text-xs text-[var(--paused)] max-w-xs">
                Não foi possível manter a tela acesa automaticamente. Desative o modo de economia se a tela apagar.
              </p>
            ) : null}
          </>
        )}
      </main>

      {sensorState !== 'error' ? (
        <footer className="shrink-0 flex flex-col items-center justify-center pt-2 gap-2">
          {countdownLeft > 0 ? (
            <button
              type="button"
              onClick={skipCountdown}
              className="min-h-[44px] rounded-xl border border-[var(--border)] px-5 text-sm font-medium text-[var(--text-muted)] hover:text-[var(--text)] cursor-pointer"
            >
              Pular contagem
            </button>
          ) : hiitState.phase === 'done' || goalReached ? (
            <button
              type="button"
              onClick={finishWorkout}
              className="min-h-[54px] w-full max-w-xs rounded-2xl bg-[var(--active)] px-6 text-base font-bold text-black hover:opacity-90 cursor-pointer"
            >
              Finalizar e ver resumo
            </button>
          ) : (
            <HoldToStopButton onComplete={finishWorkout} />
          )}
        </footer>
      ) : null}
    </div>
  );
};
