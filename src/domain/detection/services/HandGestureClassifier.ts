import { HandGesture } from '../types';

export const GESTURE_CONFIRM_MS = 1500;

export interface NormalizedLandmark {
  x: number;
  y: number;
  z: number;
}

function distance2D(a: NormalizedLandmark, b: NormalizedLandmark): number {
  return Math.hypot(a.x - b.x, a.y - b.y);
}

/**
 * Classifies a 21-point hand landmark array as 'open' (palm),
 * 'fist' (closed hand), or 'none' (ambiguous / partial).
 * Uses scale-invariant tip-to-wrist vs. PIP-to-wrist ratios.
 */
export function classifyHandLandmarks(
  landmarks: readonly NormalizedLandmark[]
): HandGesture {
  if (landmarks.length < 21) return 'none';
  const wrist = landmarks[0];

  const fingers: ReadonlyArray<readonly [number, number, number]> = [
    [8, 6, 5],
    [12, 10, 9],
    [16, 14, 13],
    [20, 18, 17],
  ];

  let extendedCount = 0;
  let curledCount = 0;

  for (const [tipIdx, pipIdx, mcpIdx] of fingers) {
    const tipDist = distance2D(landmarks[tipIdx], wrist);
    const pipDist = distance2D(landmarks[pipIdx], wrist);
    const mcpDist = distance2D(landmarks[mcpIdx], wrist);

    if (tipDist > pipDist * 1.15 && tipDist > mcpDist * 1.25) {
      extendedCount += 1;
    } else if (tipDist < pipDist * 1.02) {
      curledCount += 1;
    }
  }

  if (extendedCount >= 4) return 'open';
  if (curledCount >= 3 && extendedCount === 0) return 'fist';
  return 'none';
}

export type PendingGestureAction = 'pause' | 'resume' | null;

export interface GestureHoldEvaluation {
  pendingAction: PendingGestureAction;
  progress: number;
  triggeredHoldState: boolean | null;
}

/**
 * Domain tracker requiring a sustained 1.5s hand gesture before toggling
 * manual workout hold (fist -> pause, open palm -> resume).
 */
export class GestureHoldTracker {
  private candidate: { gesture: HandGesture; startTs: number } | null = null;

  public reset(): void {
    this.candidate = null;
  }

  public evaluate(
    gesture: HandGesture,
    ts: number,
    isCurrentlyHeld: boolean
  ): GestureHoldEvaluation {
    const expectedGesture: HandGesture = isCurrentlyHeld ? 'open' : 'fist';

    if (gesture !== expectedGesture) {
      this.candidate = null;
      return { pendingAction: null, progress: 0, triggeredHoldState: null };
    }

    const action: 'pause' | 'resume' = gesture === 'fist' ? 'pause' : 'resume';

    if (!this.candidate || this.candidate.gesture !== gesture) {
      this.candidate = { gesture, startTs: ts };
      return { pendingAction: action, progress: 0.05, triggeredHoldState: null };
    }

    const elapsed = Math.max(0, ts - this.candidate.startTs);
    const progress = Math.min(1, elapsed / GESTURE_CONFIRM_MS);

    if (elapsed >= GESTURE_CONFIRM_MS) {
      this.candidate = null;
      return {
        pendingAction: null,
        progress: 0,
        triggeredHoldState: gesture === 'fist',
      };
    }

    return {
      pendingAction: action,
      progress,
      triggeredHoldState: null,
    };
  }
}
