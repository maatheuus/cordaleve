import { HandGesture } from '../types/workout';

// Official MediaPipe Tasks Vision WASM and HandLandmarker model endpoints
const WASM_URL = 'https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@0.10.21/wasm';
const MODEL_URL =
  'https://storage.googleapis.com/mediapipe-models/hand_landmarker/hand_landmarker/float16/1/hand_landmarker.task';

interface NormalizedLandmark {
  x: number;
  y: number;
  z: number;
}

interface LandmarkerInstance {
  detectForVideo: (
    video: HTMLVideoElement,
    timestampMs: number
  ) => { landmarks?: NormalizedLandmark[][] };
  close?: () => void;
}

let cachedPromise: Promise<LandmarkerInstance> | null = null;

async function getOrCreateLandmarker(): Promise<LandmarkerInstance> {
  if (cachedPromise) return cachedPromise;

  cachedPromise = (async () => {
    const mp = await import('@mediapipe/tasks-vision');
    const vision = await mp.FilesetResolver.forVisionTasks(WASM_URL);

    try {
      return (await mp.HandLandmarker.createFromOptions(vision, {
        baseOptions: {
          modelAssetPath: MODEL_URL,
          delegate: 'GPU',
        },
        runningMode: 'VIDEO',
        numHands: 1,
        minHandDetectionConfidence: 0.55,
        minHandPresenceConfidence: 0.5,
        minTrackingConfidence: 0.5,
      })) as LandmarkerInstance;
    } catch {
      // Fallback to CPU delegate if WebGL/GPU initialization fails
      return (await mp.HandLandmarker.createFromOptions(vision, {
        baseOptions: {
          modelAssetPath: MODEL_URL,
          delegate: 'CPU',
        },
        runningMode: 'VIDEO',
        numHands: 1,
        minHandDetectionConfidence: 0.55,
        minHandPresenceConfidence: 0.5,
        minTrackingConfidence: 0.5,
      })) as LandmarkerInstance;
    }
  })();

  try {
    return await cachedPromise;
  } catch (err) {
    // Allow retry on subsequent toggle/start if loading failed (e.g., temporarily offline)
    cachedPromise = null;
    throw err;
  }
}

function dist(a: NormalizedLandmark, b: NormalizedLandmark): number {
  return Math.hypot(a.x - b.x, a.y - b.y);
}

/**
 * Classifies a 21-point MediaPipe hand landmark array as 'open' (palm),
 * 'fist' (closed hand), or 'none' (ambiguous / partial).
 * Uses scale-invariant tip-to-wrist vs. PIP-to-wrist ratios so it stays
 * reliable regardless of hand orientation or distance.
 */
export function classifyHandLandmarks(landmarks: NormalizedLandmark[]): HandGesture {
  if (landmarks.length < 21) return 'none';
  const wrist = landmarks[0];

  // Index, Middle, Ring, Pinky: [tipIndex, pipIndex, mcpIndex]
  const fingers: Array<[number, number, number]> = [
    [8, 6, 5],
    [12, 10, 9],
    [16, 14, 13],
    [20, 18, 17],
  ];

  let extendedCount = 0;
  let curledCount = 0;

  for (const [tipIdx, pipIdx, mcpIdx] of fingers) {
    const tipDist = dist(landmarks[tipIdx], wrist);
    const pipDist = dist(landmarks[pipIdx], wrist);
    const mcpDist = dist(landmarks[mcpIdx], wrist);

    if (tipDist > pipDist * 1.15 && tipDist > mcpDist * 1.25) {
      extendedCount += 1;
    } else if (tipDist < pipDist * 1.02) {
      curledCount += 1;
    }
  }

  // Open hand: all 4 main fingers clearly extended (thumb optional for robustness)
  if (extendedCount >= 4) return 'open';
  // Closed fist: at least 3 of 4 main fingers curled and none clearly extended
  if (curledCount >= 3 && extendedCount === 0) return 'fist';
  return 'none';
}

export interface HandGestureHandle {
  stop: () => void;
}

export interface HandGestureCallbacks {
  onStatus?: (status: 'loading' | 'ready' | 'error', message?: string) => void;
  onGesture?: (gesture: HandGesture, ts: number) => void;
}

/**
 * Starts low-power (~3.5 fps) hand gesture detection on the existing camera <video>.
 * Reuses the active MediaStream without opening a second camera (iOS Safari safe).
 */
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
      // MediaPipe VIDEO mode requires strictly monotonically increasing timestamps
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

    // ~3.5 fps (every 280 ms) keeps CPU/GPU overhead and battery drain low
    timerId = window.setTimeout(tick, 280);
  };

  timerId = window.setTimeout(tick, 280);

  return {
    stop: () => {
      stopped = true;
      if (timerId) window.clearTimeout(timerId);
    },
  };
}
