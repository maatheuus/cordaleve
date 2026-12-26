import { useCallback, useEffect, useRef, useState } from 'react';
import { JumpEngine } from '../../domain/detection/services/JumpEngine';
import {
  CalibrationData,
  CameraFacing,
  DetectionMode,
  EngineDiagnostics,
} from '../../domain/detection/types';
import { playCue, unlockAudio } from '../../infrastructure/feedback/audioCueAdapter';
import { triggerHaptic } from '../../infrastructure/feedback/hapticAdapter';
import {
  MotionHandle,
  startCameraSource,
} from '../../infrastructure/sensors/cameraMotionAdapter';
import {
  requestPocketMotionPermission,
  startPocketSource,
} from '../../infrastructure/sensors/pocketMotionAdapter';

export type CalibrationPhase = 'intro' | 'running' | 'done' | 'error';

export const CALIBRATION_TARGET_SECONDS = 5;

interface UseCalibrationSessionOptions {
  mode: DetectionMode;
  cameraFacing: CameraFacing;
  soundEnabled: boolean;
}

export function useCalibrationSession({
  mode,
  cameraFacing,
  soundEnabled,
}: UseCalibrationSessionOptions) {
  const [phase, setPhase] = useState<CalibrationPhase>('intro');
  const [secondsLeft, setSecondsLeft] = useState(CALIBRATION_TARGET_SECONDS);
  const [signalLevel, setSignalLevel] = useState(0);
  const [peaksDetected, setPeaksDetected] = useState(0);
  const [diagnostics, setDiagnostics] = useState<EngineDiagnostics | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [result, setResult] = useState<CalibrationData | null>(null);

  const videoRef = useRef<HTMLVideoElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const handleRef = useRef<MotionHandle | null>(null);
  const intervalRef = useRef<number>(0);

  const cleanup = useCallback(() => {
    if (intervalRef.current) {
      window.clearInterval(intervalRef.current);
      intervalRef.current = 0;
    }
    handleRef.current?.stop();
    handleRef.current = null;
  }, []);

  useEffect(() => {
    return () => cleanup();
  }, [cleanup]);

  const resetToIntro = useCallback(() => {
    cleanup();
    setPhase('intro');
    setErrorMsg(null);
  }, [cleanup]);

  const startCalibration = useCallback(async () => {
    cleanup();
    unlockAudio();
    setErrorMsg(null);
    setPeaksDetected(0);
    setSecondsLeft(CALIBRATION_TARGET_SECONDS);
    setDiagnostics(null);

    const engine = new JumpEngine(
      { mode, sensitivity: 1.0 },
      {
        onJump: (total) => {
          setPeaksDetected(total);
          playCue('calibrationTick', soundEnabled);
          triggerHaptic(15);
        },
      }
    );

    try {
      if (mode === 'camera') {
        if (!videoRef.current || !canvasRef.current) return;
        handleRef.current = await startCameraSource(
          videoRef.current,
          canvasRef.current,
          (sample) => {
            engine.push(sample.nowPerf, sample.value, {
              centroidX: sample.centroidX,
              movingRatio: sample.movingRatio,
              status: sample.status,
            });
            const snap = engine.getSnapshot(sample.nowPerf);
            setSignalLevel(snap.lastSignalLevel);
            setDiagnostics(snap.diagnostics);
          },
          undefined,
          cameraFacing
        );
      } else {
        await requestPocketMotionPermission();
        handleRef.current = startPocketSource(
          (sample) => {
            engine.push(sample.nowPerf, sample.value, { status: sample.status });
            const snap = engine.getSnapshot(sample.nowPerf);
            setSignalLevel(snap.lastSignalLevel);
            setDiagnostics(snap.diagnostics);
          },
          () => {
            cleanup();
            setErrorMsg(
              'Nenhum dado do acelerômetro foi recebido. No computador não há sensor de movimento — teste no celular ou use Câmera leve.'
            );
            setPhase('error');
          }
        );
      }

      setPhase('running');
      const startTs = performance.now();

      intervalRef.current = window.setInterval(() => {
        const elapsedSec = (performance.now() - startTs) / 1000;
        const remaining = Math.max(0, Math.ceil(CALIBRATION_TARGET_SECONDS - elapsedSec));
        setSecondsLeft(remaining);

        if (elapsedSec >= CALIBRATION_TARGET_SECONDS) {
          cleanup();
          const cal = engine.getCalibrationStats();
          if (cal) {
            setResult(cal);
            setPhase('done');
            playCue('calibrationDone', soundEnabled);
            triggerHaptic([30, 40, 50]);
          } else {
            setErrorMsg(
              'Não detectamos pulos regulares suficientes nesses 5 segundos. Tente novamente pulando um pouco mais forte ou mais perto da câmera.'
            );
            setPhase('error');
          }
        }
      }, 150);
    } catch (err) {
      cleanup();
      setErrorMsg(err instanceof Error ? err.message : 'Falha ao acessar o sensor.');
      setPhase('error');
    }
  }, [cameraFacing, cleanup, mode, soundEnabled]);

  return {
    phase,
    secondsLeft,
    signalLevel,
    peaksDetected,
    diagnostics,
    errorMsg,
    result,
    videoRef,
    canvasRef,
    startCalibration,
    cleanup,
    resetToIntro,
  };
}
