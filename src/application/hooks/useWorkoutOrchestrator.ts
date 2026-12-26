import { useCallback, useEffect, useRef, useState } from 'react';
import { EngineSnapshot, JumpEngine } from '../../domain/detection/services/JumpEngine';
import { EMPTY_DIAGNOSTICS } from '../../domain/detection/types';
import { AppSettings } from '../../domain/settings/AppSettings';
import {
  ActiveCheckpoint,
  createWorkoutSession,
  hasMeaningfulActivity,
  WorkoutSession,
} from '../../domain/workout/entities/WorkoutSession';
import {
  HiitStateMachine,
  HiitStateSnapshot,
} from '../../domain/workout/services/HiitStateMachine';
import {
  calculateGoalProgress,
  isWorkoutGoalReached,
  WorkoutPlan,
} from '../../domain/workout/value-objects/WorkoutPlan';
import { playCue, unlockAudio } from '../../infrastructure/feedback/audioCueAdapter';
import { triggerHaptic } from '../../infrastructure/feedback/hapticAdapter';
import { cancelSpeech, speakCue } from '../../infrastructure/feedback/speechAdapter';
import { useHandGestureLock } from './useHandGestureLock';
import { useMotionSensorStream } from './useMotionSensorStream';
import { usePocketCountdown } from './usePocketCountdown';

interface UseWorkoutOrchestratorOptions {
  settings: AppSettings;
  resumeCheckpoint: ActiveCheckpoint | null;
  onPersistCheckpoint: (cp: ActiveCheckpoint) => void;
  onFinishWorkout: (session: WorkoutSession) => void;
}

export function useWorkoutOrchestrator({
  settings,
  resumeCheckpoint,
  onPersistCheckpoint,
  onFinishWorkout,
}: UseWorkoutOrchestratorOptions) {
  const mode = settings.mode;
  const plan: WorkoutPlan = resumeCheckpoint?.plan ?? settings.plan;

  const soundRef = useRef(settings.soundEnabled);
  const voiceRef = useRef(settings.voiceEnabled);
  const onPersistCheckpointRef = useRef(onPersistCheckpoint);
  soundRef.current = settings.soundEnabled;
  voiceRef.current = settings.voiceEnabled;
  onPersistCheckpointRef.current = onPersistCheckpoint;

  const initialCountdown =
    !resumeCheckpoint && mode === 'pocket' && settings.pocketCountdownSec > 0
      ? settings.pocketCountdownSec
      : 0;

  const { countdownLeft, skipCountdown } = usePocketCountdown({
    initialSeconds: initialCountdown,
    soundEnabled: settings.soundEnabled,
    voiceEnabled: settings.voiceEnabled,
  });

  const hiitMachineRef = useRef(new HiitStateMachine(plan.hiitRestSec));
  const [hiitState, setHiitState] = useState<HiitStateSnapshot>(() =>
    hiitMachineRef.current.getSnapshot()
  );

  const [goalReached, setGoalReached] = useState(false);
  const goalReachedRef = useRef(false);
  const lastAnnouncedMinRef = useRef(
    Math.floor((resumeCheckpoint?.activeMs ?? 0) / 60_000)
  );

  const [snap, setSnap] = useState<EngineSnapshot>(() => ({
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
  }));

  const sessionStartRef = useRef<number>(resumeCheckpoint?.startedAt ?? Date.now());
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const engineRef = useRef<JumpEngine | null>(null);
  const finishedRef = useRef(false);

  // Instantiate JumpEngine per mode / resumed checkpoint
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
          const hiitPhase = hiitMachineRef.current.getPhase();
          if (hiitPhase === 'rest' || hiitPhase === 'done') return;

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
              speakCue(
                `Série ${s.sets.length} encerrada. ${lastSet.jumps} pulos.`,
                voiceRef.current
              );
            }
          }
        },
      }
    );

    if (resumeCheckpoint) {
      engine.seedFromCheckpoint(resumeCheckpoint);
    }
    engineRef.current = engine;
    lastAnnouncedMinRef.current = Math.floor((resumeCheckpoint?.activeMs ?? 0) / 60_000);

    return () => {
      cancelSpeech();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [mode, resumeCheckpoint]);

  // Live sync sensitivity & calibration updates
  useEffect(() => {
    engineRef.current?.updateConfig({
      sensitivity: settings.sensitivity,
      calibration: settings.calibration[mode],
    });
  }, [mode, settings.calibration, settings.sensitivity]);

  // Connect camera or pocket accelerometer stream
  const { sensorState, sensorError, stopSensors } = useMotionSensorStream({
    enabled: countdownLeft === 0,
    mode,
    cameraFacing: settings.cameraFacing,
    videoRef,
    canvasRef,
    onSample: (sample) => {
      const hiitPhase = hiitMachineRef.current.getPhase();
      if (hiitPhase === 'rest' || hiitPhase === 'done') return;
      engineRef.current?.push(sample.nowPerf, sample.value, {
        centroidX: sample.centroidX,
        movingRatio: sample.movingRatio,
        status: sample.status,
      });
    },
  });

  // Connect optional MediaPipe hand-gesture lock in camera mode
  const gestureLock = useHandGestureLock({
    enabled:
      mode === 'camera' &&
      sensorState === 'ready' &&
      countdownLeft === 0 &&
      settings.handGesturesEnabled,
    videoRef,
    engineRef,
    finishedRef,
    soundEnabled: settings.soundEnabled,
    voiceEnabled: settings.voiceEnabled,
    onSnapshotUpdate: setSnap,
  });

  // 10 Hz UI snapshot, Goal check, HIIT transitions & 5s checkpoint auto-save
  useEffect(() => {
    if (countdownLeft > 0) return;

    const uiTimer = window.setInterval(() => {
      const engine = engineRef.current;
      if (!engine || finishedRef.current) return;
      const now = performance.now();

      if (hiitMachineRef.current.getPhase() === 'work') {
        engine.push(now, null);
      }
      const nextSnap = engine.getSnapshot(now);
      setSnap(nextSnap);

      const currentMin = Math.floor(nextSnap.activeMs / 60_000);
      if (
        plan.type !== 'hiit' &&
        currentMin > lastAnnouncedMinRef.current &&
        currentMin > 0
      ) {
        lastAnnouncedMinRef.current = currentMin;
        const unit = currentMin === 1 ? 'minuto' : 'minutos';
        speakCue(
          `${currentMin} ${unit}. ${nextSnap.estimatedJumps} pulos.`,
          voiceRef.current
        );
      }

      if (
        plan.type === 'goal' &&
        !goalReachedRef.current &&
        isWorkoutGoalReached(plan, nextSnap.activeMs, nextSnap.estimatedJumps)
      ) {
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

      if (plan.type === 'hiit') {
        const { snapshot: nextHiit, event } = hiitMachineRef.current.step(
          now,
          nextSnap.activeMs,
          plan
        );
        setHiitState(nextHiit);

        switch (event.type) {
          case 'hiit_completed':
            playCue('goalReached', soundRef.current);
            triggerHaptic([60, 50, 100]);
            speakCue('Todos os rounds concluídos! Bom trabalho.', voiceRef.current);
            break;
          case 'round_rest_started':
            playCue('roundRest', soundRef.current);
            triggerHaptic([40, 30, 40]);
            speakCue(
              `Round ${event.completedRound} concluído. Descanse ${event.restSec} segundos.`,
              voiceRef.current
            );
            break;
          case 'rest_countdown_tick':
            playCue('countdownTick', soundRef.current);
            triggerHaptic(18);
            break;
          case 'round_work_started':
            playCue('countdownGo', soundRef.current);
            triggerHaptic([35, 30, 45]);
            speakCue(`Round ${event.round}. Valendo!`, voiceRef.current);
            break;
          case 'none':
            break;
        }
      }
    }, 100);

    const checkpointTimer = window.setInterval(() => {
      if (!engineRef.current || finishedRef.current) return;
      const current = engineRef.current.getSnapshot(performance.now());
      if (hasMeaningfulActivity(current.activeMs, current.estimatedJumps)) {
        onPersistCheckpointRef.current({
          startedAt: sessionStartRef.current,
          updatedAt: Date.now(),
          mode,
          activeMs: current.activeMs,
          estimatedJumps: current.estimatedJumps,
          pausesCount: current.pausesCount,
          longestSetMs: current.longestSetMs,
          sets: current.sets,
          plan,
        });
      }
    }, 5000);

    return () => {
      window.clearInterval(uiTimer);
      window.clearInterval(checkpointTimer);
      // Save progress automatically if user navigates away via Browser Back / OS gesture mid-workout
      if (engineRef.current && !finishedRef.current) {
        const current = engineRef.current.getSnapshot(performance.now());
        if (hasMeaningfulActivity(current.activeMs, current.estimatedJumps)) {
          onPersistCheckpointRef.current({
            startedAt: sessionStartRef.current,
            updatedAt: Date.now(),
            mode,
            activeMs: current.activeMs,
            estimatedJumps: current.estimatedJumps,
            pausesCount: current.pausesCount,
            longestSetMs: current.longestSetMs,
            sets: current.sets,
            plan,
          });
        }
      }
    };
  }, [countdownLeft, mode, plan]);

  const finishWorkout = useCallback(() => {
    if (finishedRef.current) return;
    finishedRef.current = true;
    stopSensors();
    cancelSpeech();
    playCue('stopped', soundRef.current);

    const endedAt = Date.now();
    const finalSnap = engineRef.current?.finalize(performance.now()) ?? snap;
    const completedPlan =
      plan.type === 'goal'
        ? goalReachedRef.current
        : plan.type === 'hiit'
          ? hiitMachineRef.current.getPhase() === 'done'
          : true;

    const session = createWorkoutSession({
      startedAt: sessionStartRef.current,
      endedAt,
      mode,
      activeMs: finalSnap.activeMs,
      estimatedJumps: finalSnap.estimatedJumps,
      avgCadence: finalSnap.avgCadence,
      longestSetMs: finalSnap.longestSetMs,
      pausesCount: finalSnap.pausesCount,
      sets: finalSnap.sets,
      plan,
      completedPlan,
    });

    onFinishWorkout(session);
  }, [mode, onFinishWorkout, plan, snap, stopSensors]);

  const goalProgress = calculateGoalProgress(plan, snap.activeMs, snap.estimatedJumps);
  const hiitWorkRemainingMs = Math.max(
    0,
    plan.hiitWorkSec * 1000 - (snap.activeMs - hiitState.roundStartActiveMs)
  );
  const hiitRoundProgress =
    plan.type === 'hiit'
      ? Math.min(
          1,
          Math.max(0, (snap.activeMs - hiitState.roundStartActiveMs) / (plan.hiitWorkSec * 1000))
        )
      : 0;

  return {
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
  };
}
