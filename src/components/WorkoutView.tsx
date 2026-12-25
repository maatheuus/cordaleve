import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  Activity,
  AlertTriangle,
  Camera,
  Eye,
  EyeOff,
  Hand,
  Mic,
  MicOff,
  Play,
  RefreshCw,
  Smartphone,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { JumpEngine } from '../engine/JumpEngine';
import {
  HandGestureHandle,
  startHandGestureLoop,
} from '../engine/handGestureDetector';
import {
  MotionHandle,
  requestPocketMotionPermission,
  startCameraSource,
  startPocketSource,
} from '../engine/motionSources';
import { cancelSpeech, playCue, speakCue, triggerHaptic, unlockAudio } from '../lib/audio';
import { formatTimer } from '../lib/format';
import { clearCheckpoint, saveCheckpoint } from '../lib/storage';
import { useWakeLock } from '../hooks/useWakeLock';
import {
  ActiveCheckpoint,
  AppSettings,
  CameraFacing,
  DetectionMode,
  EngineSnapshot,
  HandGesture,
  WorkoutSession,
} from '../types/workout';
import { DiagnosticsPanel } from './DiagnosticsPanel';
import { HoldToStopButton } from './HoldToStopButton';

interface WorkoutViewProps {
  settings: AppSettings;
  resumeCheckpoint?: ActiveCheckpoint | null;
  onToggleSound: () => void;
  onToggleVoice: () => void;
  onToggleHandGestures: () => void;
  onSwitchMode: (mode: DetectionMode) => void;
  onSwitchCameraFacing: (facing: CameraFacing) => void;
  onFinish: (session: WorkoutSession) => void;
  onAbort: () => void;
}

const GESTURE_CONFIRM_MS = 1500;

const STATE_LABELS = {
  idle: 'Pronto',
  jumping: 'Pulando',
  paused: 'Pausa curta',
} as const;

const EMPTY_DIAGNOSTICS = {
  samples: [],
  currentThreshold: 0.035,
  lastAmplitude: 0,
  movingRatio: 0,
  centroidXSpan: 0,
  acceptedPeaks: 0,
  rejectedReason: 'still' as const,
};

export const WorkoutView: React.FC<WorkoutViewProps> = ({
  settings,
  resumeCheckpoint,
  onToggleSound,
  onToggleVoice,
  onToggleHandGestures,
  onSwitchMode,
  onSwitchCameraFacing,
  onFinish,
  onAbort,
}) => {
  const mode = settings.mode;
  const plan = resumeCheckpoint?.plan ?? settings.plan;
  const soundRef = useRef(settings.soundEnabled);
  const voiceRef = useRef(settings.voiceEnabled);
  soundRef.current = settings.soundEnabled;
  voiceRef.current = settings.voiceEnabled;

  const initialCountdown =
    !resumeCheckpoint && mode === 'pocket' && settings.pocketCountdownSec > 0
      ? settings.pocketCountdownSec
      : 0;

  const [countdownLeft, setCountdownLeft] = useState(initialCountdown);
  const [sensorState, setSensorState] = useState<'starting' | 'ready' | 'error'>('starting');
  const [sensorError, setSensorError] = useState<string | null>(null);
  const [showPreview, setShowPreview] = useState(false);
  const [showDiagnostics, setShowDiagnostics] = useState(settings.showDiagnosticsDefault);

  // Hand gesture lock state (optional MediaPipe HandLandmarker in camera mode)
  const [gestureStatus, setGestureStatus] = useState<'off' | 'loading' | 'ready' | 'error'>('off');
  const [gestureError, setGestureError] = useState<string | null>(null);
  const [gestureHoldProgress, setGestureHoldProgress] = useState(0);
  const [pendingGestureAction, setPendingGestureAction] = useState<'pause' | 'resume' | null>(null);
  const gestureCandidateRef = useRef<{ gesture: HandGesture; startTs: number } | null>(null);
  const handHandleRef = useRef<HandGestureHandle | null>(null);

  // HIIT state
  const [hiitPhase, setHiitPhase] = useState<'work' | 'rest' | 'done'>('work');
  const [hiitRound, setHiitRound] = useState(1);
  const [hiitRoundStartActiveMs, setHiitRoundStartActiveMs] = useState(0);
  const [hiitRestRemainingSec, setHiitRestRemainingSec] = useState(plan.hiitRestSec);
  const hiitPhaseRef = useRef<'work' | 'rest' | 'done'>('work');
  const hiitRoundRef = useRef(1);
  const hiitRoundStartRef = useRef(0);
  const restEndPerfRef = useRef(0);
  hiitPhaseRef.current = hiitPhase;
  hiitRoundRef.current = hiitRound;
  hiitRoundStartRef.current = hiitRoundStartActiveMs;

  // Goal & voice announcement milestones
  const [goalReached, setGoalReached] = useState(false);
  const goalReachedRef = useRef(false);
  const lastAnnouncedMinRef = useRef(0);

  const [snap, setSnap] = useState<EngineSnapshot>({
    state: 'idle',
    manualHold: false,
    activeMs: resumeCheckpoint?.activeMs ?? 0,
    currentSetMs: 0,
    currentSetJumps: 0,
    estimatedJumps: resumeCheckpoint?.estimatedJumps ?? 0,
    currentCadence: 0,
    avgCadence: 0,
    longestSetMs: resumeCheckpoint?.longestSetMs ?? 0,
    pausesCount: resumeCheckpoint?.pausesCount ?? 0,
    sets: resumeCheckpoint?.sets ?? [],
    lastSignalLevel: 0,
    lastPeakAt: 0,
    motionStatus: 'still',
    diagnostics: EMPTY_DIAGNOSTICS,
  });

  const sessionStartRef = useRef<number>(resumeCheckpoint?.startedAt ?? Date.now());
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const engineRef = useRef<JumpEngine | null>(null);
  const handleRef = useRef<MotionHandle | null>(null);
  const finishedRef = useRef(false);

  const wakeLockStatus = useWakeLock(sensorState === 'ready' || countdownLeft > 0);

  const stopSensors = useCallback(() => {
    handleRef.current?.stop();
    handleRef.current = null;
  }, []);

  // Pocket countdown timer before starting sensor tracking
  useEffect(() => {
    if (countdownLeft <= 0) return;
    unlockAudio();
    if (countdownLeft === initialCountdown) {
      speakCue(`Guarde o celular no bolso. Começando em ${countdownLeft} segundos.`, voiceRef.current);
    }
    const timer = window.setTimeout(() => {
      const next = countdownLeft - 1;
      if (next > 0 && next <= 3) {
        playCue('countdownTick', soundRef.current);
        triggerHaptic(18);
      } else if (next === 0) {
        playCue('countdownGo', soundRef.current);
        triggerHaptic([35, 30, 35]);
        speakCue('Valendo!', voiceRef.current);
      }
      setCountdownLeft(next);
    }, 1000);
    return () => window.clearTimeout(timer);
  }, [countdownLeft, initialCountdown]);

  // Create JumpEngine once per session/mode
  useEffect(() => {
    unlockAudio();
    const engine = new JumpEngine(
      {
        mode,
        sensitivity: settings.sensitivity,
        calibration: settings.calibration[mode],
      },
      {
        onStateChange: (next, prev) => {
          if (hiitPhaseRef.current === 'rest' || hiitPhaseRef.current === 'done') return;
          if (next === 'jumping') {
            playCue('jumping', soundRef.current);
            triggerHaptic(35);
          } else if (next === 'paused' && prev === 'jumping') {
            playCue('paused', soundRef.current);
            triggerHaptic(20);
          } else if (next === 'idle' && prev === 'paused') {
            playCue('setEnded', soundRef.current);
            triggerHaptic([20, 40, 20]);
            const s = engine.getSnapshot(performance.now());
            if (s.sets.length > 0 && plan.type === 'free') {
              const lastSet = s.sets[s.sets.length - 1];
              speakCue(`Série ${s.sets.length} encerrada. ${lastSet.jumps} pulos.`, voiceRef.current);
            }
          }
        },
      }
    );

    if (resumeCheckpoint) {
      engine.seedFromCheckpoint(resumeCheckpoint);
    }
    engineRef.current = engine;
    lastAnnouncedMinRef.current = Math.floor((resumeCheckpoint?.activeMs ?? 0) / 60000);

    return () => {
      cancelSpeech();
    };
    // Intentionally recreate only when mode/resumeCheckpoint changes
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [mode, resumeCheckpoint]);

  // Keep engine sensitivity & calibration updated live
  useEffect(() => {
    engineRef.current?.updateConfig({
      sensitivity: settings.sensitivity,
      calibration: settings.calibration[mode],
    });
  }, [mode, settings.calibration, settings.sensitivity]);

  // Start & manage sensor stream (also re-runs cleanly when cameraFacing flips)
  useEffect(() => {
    if (countdownLeft > 0) return;

    let cancelled = false;
    setSensorState('starting');
    setSensorError(null);
    stopSensors();

    const boot = async () => {
      const engine = engineRef.current;
      if (!engine) return;
      try {
        if (mode === 'camera') {
          if (!videoRef.current || !canvasRef.current) return;
          const handle = await startCameraSource(
            videoRef.current,
            canvasRef.current,
            (sample) => {
              if (hiitPhaseRef.current === 'rest' || hiitPhaseRef.current === 'done') return;
              engine.push(sample.nowPerf, sample.value, {
                centroidX: sample.centroidX,
                movingRatio: sample.movingRatio,
                status: sample.status,
              });
            },
            () => {
              if (!cancelled) setSensorState('ready');
            },
            settings.cameraFacing
          );
          if (cancelled) {
            handle.stop();
            return;
          }
          handleRef.current = handle;
        } else {
          await requestPocketMotionPermission();
          if (cancelled) return;
          const handle = startPocketSource(
            (sample) => {
              if (hiitPhaseRef.current === 'rest' || hiitPhaseRef.current === 'done') return;
              engine.push(sample.nowPerf, sample.value, { status: sample.status });
            },
            () => {
              if (cancelled) return;
              setSensorError(
                'Nenhum movimento recebido do acelerômetro. Em computadores não há sensor — use no celular ou alterne para Câmera leve.'
              );
              setSensorState('error');
            }
          );
          handleRef.current = handle;
          setSensorState('ready');
        }
      } catch (err) {
        if (cancelled) return;
        setSensorError(
          err instanceof Error ? err.message : 'Não foi possível iniciar o sensor.'
        );
        setSensorState('error');
      }
    };

    void boot();

    return () => {
      cancelled = true;
      stopSensors();
    };
  }, [countdownLeft, mode, settings.cameraFacing, stopSensors]);

  // Start & stop optional low-power (~3.5 fps) hand gesture detector on existing video element
  useEffect(() => {
    const shouldRun =
      mode === 'camera' &&
      sensorState === 'ready' &&
      countdownLeft === 0 &&
      settings.handGesturesEnabled;

    if (!shouldRun) {
      handHandleRef.current?.stop();
      handHandleRef.current = null;
      gestureCandidateRef.current = null;
      setGestureHoldProgress(0);
      setPendingGestureAction(null);
      setGestureStatus('off');
      setGestureError(null);
      return;
    }

    const videoEl = videoRef.current;
    if (!videoEl) return;

    let cancelled = false;
    setGestureError(null);

    const start = async () => {
      try {
        const handle = await startHandGestureLoop(videoEl, {
          onStatus: (st, msg) => {
            if (cancelled) return;
            setGestureStatus(st);
            if (st === 'error' && msg) setGestureError(msg);
          },
          onGesture: (gesture, ts) => {
            if (cancelled || !engineRef.current || finishedRef.current) return;
            const engine = engineRef.current;
            const isHeld = engine.isManualHold();

            // Only react to opposite gesture: fist pauses when unlocked; open resumes when locked
            const wantedGesture: HandGesture = isHeld ? 'open' : 'fist';
            if (gesture !== wantedGesture) {
              gestureCandidateRef.current = null;
              setGestureHoldProgress(0);
              setPendingGestureAction(null);
              return;
            }

            if (
              !gestureCandidateRef.current ||
              gestureCandidateRef.current.gesture !== gesture
            ) {
              gestureCandidateRef.current = { gesture, startTs: ts };
              setPendingGestureAction(gesture === 'fist' ? 'pause' : 'resume');
              setGestureHoldProgress(0.05);
              return;
            }

            const elapsed = ts - gestureCandidateRef.current.startTs;
            const pct = Math.min(1, elapsed / GESTURE_CONFIRM_MS);
            setGestureHoldProgress(pct);

            if (elapsed >= GESTURE_CONFIRM_MS) {
              gestureCandidateRef.current = null;
              setGestureHoldProgress(0);
              setPendingGestureAction(null);

              if (gesture === 'fist') {
                engine.setManualHold(true, ts);
                playCue('gestureHold', soundRef.current);
                triggerHaptic([40, 30, 40]);
                speakCue('Pausado pela mão.', voiceRef.current);
              } else {
                engine.setManualHold(false, ts);
                playCue('gestureRelease', soundRef.current);
                triggerHaptic([25, 25, 50]);
                speakCue('Retomado.', voiceRef.current);
              }
              setSnap(engine.getSnapshot(ts));
            }
          },
        });
        if (cancelled) {
          handle.stop();
          return;
        }
        handHandleRef.current = handle;
      } catch {
        // Error state already set via onStatus callback; automatic jump tracking keeps running
      }
    };

    void start();

    return () => {
      cancelled = true;
      handHandleRef.current?.stop();
      handHandleRef.current = null;
      gestureCandidateRef.current = null;
      setGestureHoldProgress(0);
      setPendingGestureAction(null);
    };
  }, [countdownLeft, mode, sensorState, settings.handGesturesEnabled]);

  const handleManualUnlock = useCallback(() => {
    if (!engineRef.current) return;
    const now = performance.now();
    engineRef.current.setManualHold(false, now);
    gestureCandidateRef.current = null;
    setGestureHoldProgress(0);
    setPendingGestureAction(null);
    playCue('gestureRelease', soundRef.current);
    triggerHaptic(25);
    speakCue('Retomado.', voiceRef.current);
    setSnap(engineRef.current.getSnapshot(now));
  }, []);

  const handleFinish = useCallback(() => {
    if (finishedRef.current) return;
    finishedRef.current = true;
    stopSensors();
    clearCheckpoint();
    cancelSpeech();
    playCue('stopped', soundRef.current);

    const endedAt = Date.now();
    const finalSnap = engineRef.current?.finalize(performance.now()) ?? snap;
    const elapsedMs = Math.max(finalSnap.activeMs, endedAt - sessionStartRef.current);

    const session: WorkoutSession = {
      id: `session-${endedAt}`,
      startedAt: sessionStartRef.current,
      endedAt,
      mode,
      activeMs: finalSnap.activeMs,
      elapsedMs,
      estimatedJumps: finalSnap.estimatedJumps,
      avgCadence: finalSnap.avgCadence,
      longestSetMs: finalSnap.longestSetMs,
      pausesCount: finalSnap.pausesCount,
      sets: finalSnap.sets,
      plan,
      completedPlan:
        plan.type === 'goal'
          ? goalReachedRef.current
          : plan.type === 'hiit'
            ? hiitPhaseRef.current === 'done'
            : true,
    };

    onFinish(session);
  }, [mode, onFinish, plan, snap, stopSensors]);

  // UI polling loop (10 Hz) + Goal / HIIT state machine + voice minute announcements
  useEffect(() => {
    if (countdownLeft > 0) return;

    const uiTimer = window.setInterval(() => {
      const engine = engineRef.current;
      if (!engine || finishedRef.current) return;
      const now = performance.now();

      if (hiitPhaseRef.current === 'work') {
        engine.push(now, null);
      }
      const nextSnap = engine.getSnapshot(now);
      setSnap(nextSnap);

      // Voice announcement every active minute (free & goal modes)
      const currentMin = Math.floor(nextSnap.activeMs / 60000);
      if (plan.type !== 'hiit' && currentMin > lastAnnouncedMinRef.current && currentMin > 0) {
        lastAnnouncedMinRef.current = currentMin;
        const unit = currentMin === 1 ? 'minuto' : 'minutos';
        speakCue(`${currentMin} ${unit}. ${nextSnap.estimatedJumps} pulos.`, voiceRef.current);
      }

      // Goal completion check
      if (plan.type === 'goal' && !goalReachedRef.current) {
        const hit =
          plan.goalMetric === 'time'
            ? nextSnap.activeMs >= plan.goalMinutes * 60000
            : nextSnap.estimatedJumps >= plan.goalJumps;
        if (hit) {
          goalReachedRef.current = true;
          setGoalReached(true);
          playCue('goalReached', soundRef.current);
          triggerHaptic([60, 40, 60, 40, 90]);
          speakCue(
            plan.goalMetric === 'time'
              ? `Meta de ${plan.goalMinutes} minutos concluída!`
              : `Meta de ${plan.goalJumps} pulos concluída!`,
            voiceRef.current
          );
        }
      }

      // HIIT phase transitions
      if (plan.type === 'hiit') {
        if (hiitPhaseRef.current === 'work') {
          const roundActiveMs = nextSnap.activeMs - hiitRoundStartRef.current;
          if (roundActiveMs >= plan.hiitWorkSec * 1000) {
            if (hiitRoundRef.current >= plan.hiitRounds) {
              hiitPhaseRef.current = 'done';
              setHiitPhase('done');
              playCue('goalReached', soundRef.current);
              triggerHaptic([60, 50, 100]);
              speakCue('Todos os rounds concluídos! Bom trabalho.', voiceRef.current);
            } else {
              hiitPhaseRef.current = 'rest';
              setHiitPhase('rest');
              restEndPerfRef.current = now + plan.hiitRestSec * 1000;
              setHiitRestRemainingSec(plan.hiitRestSec);
              playCue('roundRest', soundRef.current);
              triggerHaptic([40, 30, 40]);
              speakCue(
                `Round ${hiitRoundRef.current} concluído. Descanse ${plan.hiitRestSec} segundos.`,
                voiceRef.current
              );
            }
          }
        } else if (hiitPhaseRef.current === 'rest') {
          const remMs = restEndPerfRef.current - now;
          const remSec = Math.max(0, Math.ceil(remMs / 1000));
          setHiitRestRemainingSec((prev) => {
            if (prev !== remSec && remSec > 0 && remSec <= 3) {
              playCue('countdownTick', soundRef.current);
              triggerHaptic(18);
            }
            return remSec;
          });
          if (remMs <= 0) {
            const nextRound = hiitRoundRef.current + 1;
            hiitRoundRef.current = nextRound;
            setHiitRound(nextRound);
            hiitPhaseRef.current = 'work';
            setHiitPhase('work');
            hiitRoundStartRef.current = nextSnap.activeMs;
            setHiitRoundStartActiveMs(nextSnap.activeMs);
            playCue('countdownGo', soundRef.current);
            triggerHaptic([35, 30, 45]);
            speakCue(`Round ${nextRound}. Valendo!`, voiceRef.current);
          }
        }
      }
    }, 100);

    // Save checkpoint every 5 s for interruption resilience
    const cpTimer = window.setInterval(() => {
      if (!engineRef.current || finishedRef.current) return;
      const s = engineRef.current.getSnapshot(performance.now());
      if (s.activeMs > 0 || s.estimatedJumps > 0) {
        saveCheckpoint({
          startedAt: sessionStartRef.current,
          updatedAt: Date.now(),
          mode,
          activeMs: s.activeMs,
          estimatedJumps: s.estimatedJumps,
          pausesCount: s.pausesCount,
          longestSetMs: s.longestSetMs,
          sets: s.sets,
          plan,
        });
      }
    }, 5000);

    return () => {
      window.clearInterval(uiTimer);
      window.clearInterval(cpTimer);
    };
  }, [countdownLeft, mode, plan]);

  const stateColor =
    snap.manualHold
      ? 'text-[var(--paused)]'
      : hiitPhase === 'rest'
        ? 'text-[var(--paused)]'
        : hiitPhase === 'done' || goalReached
          ? 'text-[var(--active)]'
          : snap.state === 'jumping'
            ? 'text-[var(--active)]'
            : snap.state === 'paused'
              ? 'text-[var(--paused)]'
              : 'text-[var(--text-muted)]';

  const currentSetNumber = snap.state === 'idle' ? snap.sets.length : snap.sets.length + 1;

  // Goal progress (0..1)
  const goalProgress =
    plan.type === 'goal'
      ? Math.min(
          1,
          plan.goalMetric === 'time'
            ? snap.activeMs / (plan.goalMinutes * 60000)
            : snap.estimatedJumps / plan.goalJumps
        )
      : 0;

  // HIIT round remaining work seconds
  const hiitWorkRemainingMs = Math.max(
    0,
    plan.hiitWorkSec * 1000 - (snap.activeMs - hiitRoundStartActiveMs)
  );
  const hiitRoundProgress =
    plan.type === 'hiit'
      ? Math.min(1, (snap.activeMs - hiitRoundStartActiveMs) / (plan.hiitWorkSec * 1000))
      : 0;

  const statusHeading =
    countdownLeft > 0
      ? 'Guarde no bolso'
      : sensorState === 'starting'
        ? 'Preparando sensor...'
        : snap.manualHold
          ? 'Pausado pela mão'
          : plan.type === 'hiit' && hiitPhase === 'rest'
            ? `Descanso · Próx. Round ${hiitRound + 1}/${plan.hiitRounds}`
            : plan.type === 'hiit' && hiitPhase === 'done'
              ? 'HIIT concluído!'
              : plan.type === 'hiit'
                ? `Round ${hiitRound}/${plan.hiitRounds} · ${STATE_LABELS[snap.state]}`
                : goalReached
                  ? `Meta atingida · ${STATE_LABELS[snap.state]}`
                  : STATE_LABELS[snap.state];

  const mainDisplayClock =
    countdownLeft > 0
      ? `${countdownLeft}s`
      : plan.type === 'hiit' && hiitPhase === 'rest'
        ? formatTimer(hiitRestRemainingSec * 1000)
        : plan.type === 'hiit' && hiitPhase === 'work'
          ? formatTimer(hiitWorkRemainingMs)
          : formatTimer(snap.activeMs);

  const motionHint =
    countdownLeft > 0
      ? 'A detecção começa automaticamente ao fim da contagem.'
      : snap.manualHold
        ? 'Mostre a mão aberta por 1,5 s ou toque em Destravar.'
        : snap.motionStatus === 'shake'
          ? 'Câmera tremendo — ignore até estabilizar'
          : snap.motionStatus === 'drift'
            ? 'Movimento lateral detectado (caminhada ignorada)'
            : plan.type === 'hiit' && hiitPhase === 'rest'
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
      {/* Minimal processing canvas (always offscreen) */}
      <canvas ref={canvasRef} className="hidden" aria-hidden="true" />

      {/* Top bar */}
      <header className="h-14 shrink-0 flex items-center justify-between gap-2">
        <div className="flex items-center gap-2 text-xs font-medium text-[var(--text-muted)] truncate">
          {mode === 'camera' ? (
            <Camera className="h-4 w-4 shrink-0" />
          ) : (
            <Smartphone className="h-4 w-4 shrink-0" />
          )}
          <span className="truncate">
            {mode === 'camera'
              ? settings.cameraFacing === 'user'
                ? 'Câmera frontal'
                : 'Câmera traseira'
              : 'No bolso'}
          </span>
          {wakeLockStatus === 'active' && (
            <>
              <span aria-hidden="true">·</span>
              <span className="hidden sm:inline">Tela ativa</span>
            </>
          )}
        </div>

        <div className="flex items-center gap-0.5 shrink-0">
          {mode === 'camera' && (
            <button
              type="button"
              onClick={onToggleHandGestures}
              className={`inline-flex min-h-[42px] min-w-[42px] items-center justify-center rounded-xl transition-colors cursor-pointer ${
                settings.handGesturesEnabled
                  ? 'bg-[var(--surface-subtle)] text-[var(--accent)]'
                  : 'text-[var(--text-muted)] hover:bg-[var(--surface-subtle)] hover:text-[var(--text)]'
              }`}
              aria-label={
                settings.handGesturesEnabled
                  ? 'Desativar gestos de mão'
                  : 'Ativar gestos de mão'
              }
              title="Gestos de mão (fechar pausa / abrir retoma)"
            >
              <Hand className="h-4 w-4" />
            </button>
          )}
          {mode === 'camera' && (
            <button
              type="button"
              onClick={() =>
                onSwitchCameraFacing(settings.cameraFacing === 'user' ? 'environment' : 'user')
              }
              className="inline-flex min-h-[42px] min-w-[42px] items-center justify-center rounded-xl text-[var(--text-muted)] hover:bg-[var(--surface-subtle)] hover:text-[var(--text)] cursor-pointer"
              aria-label="Alternar câmera frontal ou traseira"
              title="Trocar câmera"
            >
              <RefreshCw className="h-4 w-4" />
            </button>
          )}
          {mode === 'camera' && sensorState === 'ready' && (
            <button
              type="button"
              onClick={() => setShowPreview((v) => !v)}
              className="inline-flex min-h-[42px] min-w-[42px] items-center justify-center rounded-xl text-[var(--text-muted)] hover:bg-[var(--surface-subtle)] hover:text-[var(--text)] cursor-pointer"
              aria-label={showPreview ? 'Ocultar prévia da câmera' : 'Mostrar prévia da câmera'}
            >
              {showPreview ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
            </button>
          )}
          <button
            type="button"
            onClick={() => setShowDiagnostics((v) => !v)}
            className={`inline-flex min-h-[42px] min-w-[42px] items-center justify-center rounded-xl transition-colors cursor-pointer ${
              showDiagnostics
                ? 'bg-[var(--surface-subtle)] text-[var(--accent)]'
                : 'text-[var(--text-muted)] hover:bg-[var(--surface-subtle)] hover:text-[var(--text)]'
            }`}
            aria-label={showDiagnostics ? 'Ocultar diagnóstico' : 'Mostrar diagnóstico ao vivo'}
            title="Diagnóstico do sinal"
          >
            <Activity className="h-4 w-4" />
          </button>
          <button
            type="button"
            onClick={onToggleVoice}
            className="inline-flex min-h-[42px] min-w-[42px] items-center justify-center rounded-xl text-[var(--text-muted)] hover:bg-[var(--surface-subtle)] hover:text-[var(--text)] cursor-pointer"
            aria-label={settings.voiceEnabled ? 'Desativar anúncios por voz' : 'Ativar anúncios por voz'}
            title="Voz"
          >
            {settings.voiceEnabled ? (
              <Mic className="h-4 w-4 text-[var(--active)]" />
            ) : (
              <MicOff className="h-4 w-4" />
            )}
          </button>
          <button
            type="button"
            onClick={onToggleSound}
            className="inline-flex min-h-[42px] min-w-[42px] items-center justify-center rounded-xl text-[var(--text-muted)] hover:bg-[var(--surface-subtle)] hover:text-[var(--text)] cursor-pointer"
            aria-label={settings.soundEnabled ? 'Silenciar bipes' : 'Ativar bipes'}
            title="Bipes"
          >
            {settings.soundEnabled ? (
              <Volume2 className="h-4 w-4 text-[var(--active)]" />
            ) : (
              <VolumeX className="h-4 w-4" />
            )}
          </button>
        </div>
      </header>

      {/* Tiny corner camera preview — off by default for battery savings */}
      <div
        className={
          mode === 'camera' && showPreview && sensorState === 'ready'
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

      {/* Main focus area */}
      <main className="flex-1 flex flex-col items-center justify-center text-center gap-5 py-4">
        {sensorState === 'error' && countdownLeft === 0 ? (
          <div className="max-w-sm space-y-5 px-2">
            <AlertTriangle className="h-10 w-10 text-[var(--paused)] mx-auto" />
            <div className="space-y-2">
              <h1 className="font-display text-2xl font-bold">Sensor indisponível</h1>
              <p className="text-sm text-[var(--text-muted)] leading-relaxed">{sensorError}</p>
            </div>
            <div className="flex flex-col gap-3">
              <button
                type="button"
                onClick={() => onSwitchMode(mode === 'camera' ? 'pocket' : 'camera')}
                className="min-h-[50px] w-full rounded-2xl bg-[var(--accent)] text-sm font-bold text-[var(--accent-ink)] hover:bg-[var(--accent-hover)] cursor-pointer"
              >
                Usar modo {mode === 'camera' ? 'No bolso' : 'Câmera leve'}
              </button>
              <button
                type="button"
                onClick={onAbort}
                className="min-h-[46px] w-full rounded-2xl border border-[var(--border)] text-sm font-medium text-[var(--text-muted)] hover:text-[var(--text)] cursor-pointer"
              >
                Voltar ao início
              </button>
            </div>
          </div>
        ) : (
          <>
            <div className="space-y-2.5">
              <p className={`font-display text-xl sm:text-2xl font-semibold tracking-tight ${stateColor}`}>
                {statusHeading}
              </p>

              <p
                className={`font-mono-tabular text-[4.5rem] sm:text-[6.5rem] font-bold leading-none tracking-tight transition-colors duration-200 ${
                  countdownLeft > 0
                    ? 'text-[var(--accent)]'
                    : hiitPhase === 'rest'
                      ? 'text-[var(--paused)]'
                      : snap.state === 'jumping' || hiitPhase === 'done'
                        ? 'text-[var(--active)]'
                        : 'text-[var(--text)]'
                }`}
              >
                {mainDisplayClock}
              </p>

              {/* Progress bar for Goal or HIIT work round */}
              {countdownLeft === 0 && (plan.type === 'goal' || (plan.type === 'hiit' && hiitPhase === 'work')) && (
                <div className="mx-auto w-60 space-y-1.5 pt-1">
                  <div className="h-2 w-full rounded-full bg-[var(--surface-subtle)] overflow-hidden">
                    <div
                      className={`h-full origin-left transition-transform duration-150 ${
                        goalReached ? 'bg-[var(--active)]' : 'bg-[var(--accent)]'
                      }`}
                      style={{
                        transform: `scaleX(${Math.max(
                          0.02,
                          plan.type === 'goal' ? goalProgress : hiitRoundProgress
                        )})`,
                      }}
                    />
                  </div>
                  <p className="text-xs text-[var(--text-muted)] font-mono-tabular">
                    {plan.type === 'goal'
                      ? plan.goalMetric === 'time'
                        ? `${formatTimer(snap.activeMs)} / ${plan.goalMinutes}:00`
                        : `${snap.estimatedJumps} / ${plan.goalJumps} pulos`
                      : `Total ativo: ${formatTimer(snap.activeMs)}`}
                  </p>
                </div>
              )}
            </div>

            {countdownLeft === 0 && (
              <>
                <div className="grid grid-cols-3 gap-6 sm:gap-10 w-full max-w-md pt-4 border-t border-[var(--border)]">
                  <div>
                    <p className="font-mono-tabular text-2xl sm:text-3xl font-bold text-[var(--text)]">
                      {currentSetNumber}
                    </p>
                    <p className="text-xs text-[var(--text-muted)] mt-1">
                      {currentSetNumber === 1 ? 'Série' : 'Séries'}
                    </p>
                  </div>
                  <div>
                    <p className="font-mono-tabular text-2xl sm:text-3xl font-bold text-[var(--text)]">
                      {snap.estimatedJumps}
                    </p>
                    <p className="text-xs text-[var(--text-muted)] mt-1">Pulos</p>
                  </div>
                  <div>
                    <p className="font-mono-tabular text-2xl sm:text-3xl font-bold text-[var(--text)]">
                      {snap.currentCadence > 0 ? snap.currentCadence : snap.avgCadence || '—'}
                    </p>
                    <p className="text-xs text-[var(--text-muted)] mt-1">pul/min</p>
                  </div>
                </div>

                {/* Gesture confirmation bar (1.5s hold) & manual unlock button */}
                {mode === 'camera' && settings.handGesturesEnabled && (
                  <div className="w-full max-w-xs space-y-2">
                    {pendingGestureAction ? (
                      <>
                        <div className="h-2 w-full rounded-full bg-[var(--surface-subtle)] overflow-hidden">
                          <div
                            className={`h-full origin-left transition-transform duration-100 ${
                              pendingGestureAction === 'pause'
                                ? 'bg-[var(--paused)]'
                                : 'bg-[var(--active)]'
                            }`}
                            style={{ transform: `scaleX(${Math.max(0.05, gestureHoldProgress)})` }}
                          />
                        </div>
                        <p className="text-xs font-semibold text-[var(--text)]">
                          {pendingGestureAction === 'pause'
                            ? 'Mão fechada — segure para pausar...'
                            : 'Mão aberta — segure para retomar...'}
                        </p>
                      </>
                    ) : gestureStatus === 'loading' ? (
                      <p className="text-xs text-[var(--text-muted)]">
                        Carregando detector de mãos...
                      </p>
                    ) : gestureStatus === 'error' && gestureError ? (
                      <p className="text-xs text-[var(--paused)] leading-relaxed">
                        {gestureError}
                      </p>
                    ) : snap.manualHold ? (
                      <button
                        type="button"
                        onClick={handleManualUnlock}
                        className="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-xl bg-[var(--active)] px-5 text-sm font-bold text-black hover:opacity-90 cursor-pointer"
                      >
                        <Play className="h-4 w-4 fill-current" />
                        <span>Destravar e retomar</span>
                      </button>
                    ) : (
                      <p className="text-xs text-[var(--text-muted)]">
                        Gestos ativos · Feche a mão 1,5 s para pausar
                      </p>
                    )}
                  </div>
                )}

                {snap.manualHold && !settings.handGesturesEnabled && (
                  <button
                    type="button"
                    onClick={handleManualUnlock}
                    className="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-xl bg-[var(--active)] px-5 text-sm font-bold text-black hover:opacity-90 cursor-pointer"
                  >
                    <Play className="h-4 w-4 fill-current" />
                    <span>Destravar e retomar</span>
                  </button>
                )}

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
              </>
            )}

            {motionHint && (
              <p className="text-xs text-[var(--text-muted)] max-w-xs leading-relaxed">
                {motionHint}
              </p>
            )}

            {(wakeLockStatus === 'denied' || wakeLockStatus === 'unsupported') && (
              <p className="text-xs text-[var(--paused)] max-w-xs">
                Não foi possível manter a tela acesa automaticamente. Desative o modo de economia se a tela apagar.
              </p>
            )}
          </>
        )}
      </main>

      {/* Bottom safe stop control */}
      {sensorState !== 'error' && (
        <footer className="shrink-0 flex flex-col items-center justify-center pt-2 gap-2">
          {countdownLeft > 0 ? (
            <button
              type="button"
              onClick={() => setCountdownLeft(0)}
              className="min-h-[44px] rounded-xl border border-[var(--border)] px-5 text-sm font-medium text-[var(--text-muted)] hover:text-[var(--text)] cursor-pointer"
            >
              Pular contagem
            </button>
          ) : hiitPhase === 'done' || goalReached ? (
            <button
              type="button"
              onClick={handleFinish}
              className="min-h-[54px] w-full max-w-xs rounded-2xl bg-[var(--active)] px-6 text-base font-bold text-black hover:opacity-90 cursor-pointer"
            >
              Finalizar e ver resumo
            </button>
          ) : (
            <HoldToStopButton onComplete={handleFinish} />
          )}
        </footer>
      )}
    </div>
  );
};
