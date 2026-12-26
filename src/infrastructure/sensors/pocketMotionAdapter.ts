import { MotionSample } from '../../domain/detection/types';
import { MotionHandle } from './cameraMotionAdapter';

interface DeviceMotionEventWithPermission extends DeviceMotionEvent {
  requestPermission?: () => Promise<'granted' | 'denied'>;
}

const GRAVITY_MS2 = 9.81;
const SENSOR_TIMEOUT_MS = 2200;

export async function requestPocketMotionPermission(): Promise<boolean> {
  if (typeof window === 'undefined' || !('DeviceMotionEvent' in window)) {
    throw new Error('Sensor de movimento indisponível neste aparelho. Use o modo Câmera leve.');
  }
  const ctor = DeviceMotionEvent as unknown as DeviceMotionEventWithPermission;
  if (typeof ctor.requestPermission === 'function') {
    const result = await ctor.requestPermission();
    if (result !== 'granted') {
      throw new Error(
        'Permissão de movimento negada no iOS. Libere em Ajustes > Safari > Movimento e Orientação.'
      );
    }
  }
  return true;
}

export function startPocketSource(
  onSample: (sample: MotionSample) => void,
  onNoSensorData?: () => void
): MotionHandle {
  let receivedAny = false;
  let stopped = false;

  const handler = (event: DeviceMotionEvent) => {
    if (stopped) return;
    const acc = event.accelerationIncludingGravity;
    if (!acc || (acc.x === null && acc.y === null && acc.z === null)) return;

    const x = acc.x ?? 0;
    const y = acc.y ?? 0;
    const z = acc.z ?? 0;
    const magG = Math.hypot(x, y, z) / GRAVITY_MS2;
    if (!Number.isFinite(magG)) return;

    receivedAny = true;
    onSample({ nowPerf: performance.now(), value: magG, status: 'ok' });
  };

  window.addEventListener('devicemotion', handler, { passive: true });

  const timeoutId = window.setTimeout(() => {
    if (!receivedAny && !stopped) {
      onNoSensorData?.();
    }
  }, SENSOR_TIMEOUT_MS);

  return {
    stop: () => {
      if (stopped) return;
      stopped = true;
      window.clearTimeout(timeoutId);
      window.removeEventListener('devicemotion', handler);
    },
  };
}
