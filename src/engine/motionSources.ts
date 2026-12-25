import { CameraFacing } from '../types/workout';

export interface MotionSample {
  nowPerf: number;
  value: number | null;
  centroidX?: number;
  movingRatio?: number;
  status?: 'ok' | 'still' | 'shake';
}

export interface MotionHandle {
  stop: () => void;
}

const PROC_W = 64;
const PROC_H = 48;
const LUMA_DIFF_THRESHOLD = 25;
const MIN_MOVING_RATIO = 0.01;
const MAX_MOVING_RATIO = 0.6;

type VideoWithRVFC = HTMLVideoElement & {
  requestVideoFrameCallback?: (cb: (now: number) => void) => number;
  cancelVideoFrameCallback?: (handle: number) => void;
};

export async function startCameraSource(
  videoEl: HTMLVideoElement,
  canvasEl: HTMLCanvasElement,
  onSample: (sample: MotionSample) => void,
  onReady?: () => void,
  facingMode: CameraFacing = 'user'
): Promise<MotionHandle> {
  if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
    throw new Error('Câmera não disponível neste navegador. Use HTTPS ou troque para o modo No bolso.');
  }

  let stream: MediaStream;
  try {
    stream = await navigator.mediaDevices.getUserMedia({
      video: {
        facingMode: { ideal: facingMode },
        width: { ideal: 320 },
        height: { ideal: 240 },
        frameRate: { ideal: 15, max: 15 },
      },
      audio: false,
    });
  } catch {
    // Fallback if requested facing camera isn't available on the device
    stream = await navigator.mediaDevices.getUserMedia({
      video: {
        width: { ideal: 320 },
        height: { ideal: 240 },
        frameRate: { ideal: 15, max: 15 },
      },
      audio: false,
    });
  }

  const video = videoEl as VideoWithRVFC;
  video.setAttribute('playsinline', '');
  video.muted = true;
  video.autoplay = true;
  video.srcObject = stream;

  await video.play();
  onReady?.();

  canvasEl.width = PROC_W;
  canvasEl.height = PROC_H;
  const ctx = canvasEl.getContext('2d', { willReadFrequently: true });
  if (!ctx) {
    stream.getTracks().forEach((t) => t.stop());
    throw new Error('Não foi possível inicializar o canvas de leitura.');
  }

  let prevLuma: Uint8Array | null = null;
  let stopped = false;
  let rafId = 0;
  let rvfcId = 0;
  let lastProcessTs = 0;

  const processFrame = (nowPerf: number) => {
    if (stopped) return;
    // Cap CPU processing to ~15 Hz even if camera delivers 30 fps
    if (nowPerf - lastProcessTs >= 60 && video.readyState >= 2) {
      lastProcessTs = nowPerf;
      ctx.drawImage(video, 0, 0, PROC_W, PROC_H);
      const px = ctx.getImageData(0, 0, PROC_W, PROC_H).data;
      const luma = new Uint8Array(PROC_W * PROC_H);
      let sumY = 0;
      let sumX = 0;
      let count = 0;

      for (let i = 0, p = 0; p < luma.length; i += 4, p++) {
        const y = (px[i] * 77 + px[i + 1] * 150 + px[i + 2] * 29) >> 8;
        luma[p] = y;
        if (prevLuma) {
          if (Math.abs(y - prevLuma[p]) > LUMA_DIFF_THRESHOLD) {
            sumY += (p / PROC_W) | 0;
            sumX += p % PROC_W;
            count++;
          }
        }
      }

      prevLuma = luma;
      const movingRatio = count / luma.length;

      if (movingRatio < MIN_MOVING_RATIO) {
        onSample({ nowPerf, value: null, movingRatio, status: 'still' });
      } else if (movingRatio > MAX_MOVING_RATIO) {
        onSample({ nowPerf, value: null, movingRatio, status: 'shake' });
      } else {
        const centroidY = 1 - sumY / count / PROC_H; // invert so upward jump = higher value
        const centroidX = sumX / count / PROC_W;
        onSample({ nowPerf, value: centroidY, centroidX, movingRatio, status: 'ok' });
      }
    }

    if (video.requestVideoFrameCallback) {
      rvfcId = video.requestVideoFrameCallback(processFrame);
    } else {
      rafId = requestAnimationFrame(processFrame);
    }
  };

  if (video.requestVideoFrameCallback) {
    rvfcId = video.requestVideoFrameCallback(processFrame);
  } else {
    rafId = requestAnimationFrame(processFrame);
  }

  return {
    stop: () => {
      stopped = true;
      if (rvfcId && video.cancelVideoFrameCallback) {
        video.cancelVideoFrameCallback(rvfcId);
      }
      if (rafId) {
        cancelAnimationFrame(rafId);
      }
      stream.getTracks().forEach((t) => t.stop());
      video.srcObject = null;
    },
  };
}

interface DeviceMotionEventWithPermission extends DeviceMotionEvent {
  requestPermission?: () => Promise<'granted' | 'denied'>;
}

export async function requestPocketMotionPermission(): Promise<boolean> {
  if (typeof window === 'undefined' || !('DeviceMotionEvent' in window)) {
    throw new Error('Sensor de movimento indisponível neste aparelho. Use o modo Câmera leve.');
  }
  const ctor = DeviceMotionEvent as unknown as DeviceMotionEventWithPermission;
  if (typeof ctor.requestPermission === 'function') {
    const result = await ctor.requestPermission();
    if (result !== 'granted') {
      throw new Error('Permissão de movimento negada no iOS. Libere em Ajustes > Safari > Movimento e Orientação.');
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
    receivedAny = true;
    const x = acc.x ?? 0;
    const y = acc.y ?? 0;
    const z = acc.z ?? 0;
    // Magnitude in units of g (9.81 m/s²). Gravity baseline ~1.0g is removed by JumpEngine bandpass.
    const magG = Math.hypot(x, y, z) / 9.81;
    onSample({ nowPerf: performance.now(), value: magG, status: 'ok' });
  };

  window.addEventListener('devicemotion', handler, { passive: true });

  const timeoutId = window.setTimeout(() => {
    if (!receivedAny && !stopped) {
      onNoSensorData?.();
    }
  }, 2200);

  return {
    stop: () => {
      stopped = true;
      window.clearTimeout(timeoutId);
      window.removeEventListener('devicemotion', handler);
    },
  };
}
