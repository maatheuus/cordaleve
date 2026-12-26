import {
  classifyHandLandmarks,
  NormalizedLandmark,
} from '../../domain/detection/services/HandGestureClassifier';
import { HandGesture } from '../../domain/detection/types';

// Version-locked to match @mediapipe/tasks-vision@1.5.0 installed in package.json
const WASM_URL = 'https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@1.5.0/wasm';
const MODEL_URL =
  'https://storage.googleapis.com/mediapipe-models/hand_landmarker/hand_landmarker/float16/1/hand_landmarker.task';

const POLL_INTERVAL_MS = 280; // ~3.5 fps for minimal battery impact

interface LandmarkerInstance {
  detectForVideo: (
    video: HTMLVideoElement,
    timestampMs: number
  ) => { landmarks?: NormalizedLandmark[][] };
  close?: () => void;
}

let cachedLandmarkerPromise: Promise<LandmarkerInstance> | null = null;

async function getOrCreateLandmarker(): Promise<LandmarkerInstance> {
  if (cachedLandmarkerPromise) return cachedLandmarkerPromise;

  cachedLandmarkerPromise = (async () => {
    const mp = await import('@mediapipe/tasks-vision');
    const vision = await mp.FilesetResolver.forVisionTasks(WASM_URL);

    const commonOptions = {
      runningMode: 'VIDEO' as const,
      numHands: 1,
      minHandDetectionConfidence: 0.55,
      minHandPresenceConfidence: 0.5,
      minTrackingConfidence: 0.5,
    };

    try {
      return (await mp.HandLandmarker.createFromOptions(vision, {
        ...commonOptions,
        baseOptions: {
          modelAssetPath: MODEL_URL,
          delegate: 'GPU',
        },
      })) as LandmarkerInstance;
    } catch {
      return (await mp.HandLandmarker.createFromOptions(vision, {
        ...commonOptions,
        baseOptions: {
          modelAssetPath: MODEL_URL,
          delegate: 'CPU',
        },
      })) as LandmarkerInstance;
    }
  })();

  try {
    return await cachedLandmarkerPromise;
  } catch (err) {
    cachedLandmarkerPromise = null;
    throw err;
  }
}

export interface HandGestureHandle {
  stop: () => void;
}

export type GestureDetectorStatus = 'loading' | 'ready' | 'error';

export interface HandGestureCallbacks {
  onStatus?: (status: GestureDetectorStatus, message?: string) => void;
  onGesture?: (gesture: HandGesture, ts: number) => void;
}

export async function startHandGestureLoop(
  videoEl: HTMLVideoElement,
  callbacks: HandGestureCallbacks
): Promise<HandGestureHandle> {
  let stopped = false;
  let timerId = 0;
  let lastVideoTs = -1;

  callbacks.onStatus?.('loading');

  let landmarker: LandmarkerInstance;
  try {
    landmarker = await getOrCreateLandmarker();
  } catch (err) {
    const msg =
      typeof navigator !== 'undefined' && !navigator.onLine
        ? 'Sem conexão para baixar o detector de mãos na primeira vez. Os pulos continuam sendo contados normalmente.'
        : 'Não foi possível carregar o detector de mãos neste aparelho. Os pulos continuam sendo contados normalmente.';
    callbacks.onStatus?.('error', msg);
    throw err instanceof Error ? err : new Error(msg);
  }

  if (stopped) {
    return { stop: () => {} };
  }

  callbacks.onStatus?.('ready');

  const tick = () => {
    if (stopped) return;

    if (videoEl.readyState >= 2 && videoEl.videoWidth > 0) {
      const now = performance.now();
      const ts = now > lastVideoTs ? now : lastVideoTs + 1;
      lastVideoTs = ts;

      try {
        const result = landmarker.detectForVideo(videoEl, ts);
        const firstHand = result.landmarks?.[0];
        const gesture = firstHand ? classifyHandLandmarks(firstHand) : 'none';
        callbacks.onGesture?.(gesture, now);
      } catch {
        callbacks.onGesture?.('none', now);
      }
    }

    timerId = window.setTimeout(tick, POLL_INTERVAL_MS);
  };

  timerId = window.setTimeout(tick, POLL_INTERVAL_MS);

  return {
    stop: () => {
      stopped = true;
      if (timerId) window.clearTimeout(timerId);
    },
  };
}
