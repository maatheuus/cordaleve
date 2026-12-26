import { MutableRefObject, useCallback, useEffect, useRef, useState } from 'react';
import {
  CameraFacing,
  DetectionMode,
  MotionSample,
} from '../../domain/detection/types';
import {
  MotionHandle,
  startCameraSource,
} from '../../infrastructure/sensors/cameraMotionAdapter';
import {
  requestPocketMotionPermission,
  startPocketSource,
} from '../../infrastructure/sensors/pocketMotionAdapter';

export type SensorConnectionState = 'starting' | 'ready' | 'error';

interface UseMotionSensorStreamOptions {
  enabled: boolean;
  mode: DetectionMode;
  cameraFacing: CameraFacing;
  videoRef: MutableRefObject<HTMLVideoElement | null>;
  canvasRef: MutableRefObject<HTMLCanvasElement | null>;
  onSample: (sample: MotionSample) => void;
}

export function useMotionSensorStream({
  enabled,
  mode,
  cameraFacing,
  videoRef,
  canvasRef,
  onSample,
}: UseMotionSensorStreamOptions) {
  const [sensorState, setSensorState] = useState<SensorConnectionState>('starting');
  const [sensorError, setSensorError] = useState<string | null>(null);
  const handleRef = useRef<MotionHandle | null>(null);
  const onSampleRef = useRef(onSample);
  onSampleRef.current = onSample;

  const stopSensors = useCallback(() => {
    handleRef.current?.stop();
    handleRef.current = null;
  }, []);

  useEffect(() => {
    if (!enabled) return;

    let cancelled = false;
    setSensorState('starting');
    setSensorError(null);
    stopSensors();

    const boot = async () => {
      try {
        if (mode === 'camera') {
          if (!videoRef.current || !canvasRef.current) return;
          const handle = await startCameraSource(
            videoRef.current,
            canvasRef.current,
            (sample) => onSampleRef.current(sample),
            () => {
              if (!cancelled) setSensorState('ready');
            },
            cameraFacing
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
            (sample) => onSampleRef.current(sample),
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

    const handlePageHide = () => {
      stopSensors();
    };
    window.addEventListener('pagehide', handlePageHide);

    return () => {
      cancelled = true;
      window.removeEventListener('pagehide', handlePageHide);
      stopSensors();
    };
  }, [cameraFacing, canvasRef, enabled, mode, stopSensors, videoRef]);

  return {
    sensorState,
    sensorError,
    stopSensors,
  };
}
