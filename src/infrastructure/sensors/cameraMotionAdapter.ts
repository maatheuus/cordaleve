import { CameraFacing, MotionSample } from '../../domain/detection/types';

export interface MotionHandle {
  stop: () => void;
}

const PROC_W = 64;
const PROC_H = 48;
const LUMA_DIFF_THRESHOLD = 25;
const MIN_MOVING_RATIO = 0.01;
const MAX_MOVING_RATIO = 0.6;
const MIN_FRAME_INTERVAL_MS = 60; // ~15 Hz processing cap

type VideoWithRVFC = HTMLVideoElement & {
  requestVideoFrameCallback?: (cb: (now: number) => void) => number;
  cancelVideoFrameCallback?: (handle: number) => void;
};

function stopMediaStream(stream: MediaStream | null): void {
  stream?.getTracks().forEach((track) => track.stop());
}

export async function startCameraSource(
  videoEl: HTMLVideoElement,
  canvasEl: HTMLCanvasElement,
  onSample: (sample: MotionSample) => void,
  onReady?: () => void,
  facingMode: CameraFacing = 'user'
): Promise<MotionHandle> {
  if (typeof navigator === 'undefined' || !navigator.mediaDevices?.getUserMedia) {
    throw new Error(
      'Câmera não disponível neste navegador. Use HTTPS ou troque para o modo No bolso.'
    );
  }

  let stream: MediaStream | null = null;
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

  try {
    await video.play();
  } catch (err) {
    stopMediaStream(stream);
    video.srcObject = null;
    throw err instanceof Error
      ? err
      : new Error('Não foi possível iniciar a reprodução local da câmera.');
  }

  onReady?.();

  canvasEl.width = PROC_W;
  canvasEl.height = PROC_H;
  const ctx = canvasEl.getContext('2d', { willReadFrequently: true });
  if (!ctx) {
    stopMediaStream(stream);
    video.srcObject = null;
    throw new Error('Não foi possível inicializar o canvas de leitura.');
  }

  let prevLuma: Uint8Array | null = null;
  let stopped = false;
  let rafId = 0;
  let rvfcId = 0;
  let lastProcessTs = 0;

  const scheduleNext = (cb: (now: number) => void) => {
    if (video.requestVideoFrameCallback) {
      rvfcId = video.requestVideoFrameCallback(cb);
    } else {
      rafId = requestAnimationFrame(cb);
    }
  };

  const processFrame = (nowPerf: number) => {
    if (stopped) return;

    if (nowPerf - lastProcessTs >= MIN_FRAME_INTERVAL_MS && video.readyState >= 2) {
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
        if (prevLuma && Math.abs(y - prevLuma[p]) > LUMA_DIFF_THRESHOLD) {
          sumY += (p / PROC_W) | 0;
          sumX += p % PROC_W;
          count++;
        }
      }

      prevLuma = luma;
      const movingRatio = count / luma.length;

      if (movingRatio < MIN_MOVING_RATIO) {
        onSample({ nowPerf, value: null, movingRatio, status: 'still' });
      } else if (movingRatio > MAX_MOVING_RATIO) {
        onSample({ nowPerf, value: null, movingRatio, status: 'shake' });
      } else {
        const centroidY = 1 - sumY / count / PROC_H;
        const centroidX = sumX / count / PROC_W;
        onSample({ nowPerf, value: centroidY, centroidX, movingRatio, status: 'ok' });
      }
    }

    scheduleNext(processFrame);
  };

  scheduleNext(processFrame);

  return {
    stop: () => {
      if (stopped) return;
      stopped = true;
      if (rvfcId && video.cancelVideoFrameCallback) {
        video.cancelVideoFrameCallback(rvfcId);
      }
      if (rafId) {
        cancelAnimationFrame(rafId);
      }
      prevLuma = null;
      ctx.clearRect(0, 0, PROC_W, PROC_H);
      stopMediaStream(stream);
      video.srcObject = null;
    },
  };
}
