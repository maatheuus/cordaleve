import { CalibrationData, DetectionMode } from '../types';
import { median } from './SignalFilter';

export const MIN_PERIOD_MS = 250; // ~240 jumps/min (4 Hz)
export const MAX_PERIOD_MS = 750; // ~80 jumps/min (1.33 Hz)
const MAX_CV = 0.28;

export interface PeakRecord {
  ts: number;
  amplitude: number;
}

export interface TripleEvaluation {
  isValid: boolean;
  intervals?: [number, number];
  cadence?: number;
}

export function isValidJumpInterval(intervalMs: number): boolean {
  return intervalMs >= MIN_PERIOD_MS && intervalMs <= MAX_PERIOD_MS;
}

export function computeBaseThreshold(
  mode: DetectionMode,
  sensitivity: number,
  calibration?: CalibrationData
): number {
  const defaultMin = mode === 'camera' ? 0.035 : 0.34;
  const calibrated = calibration?.baseAmplitude
    ? Math.max(mode === 'camera' ? 0.02 : 0.2, calibration.baseAmplitude * 0.42)
    : defaultMin;
  const clampedSens = Math.max(0.5, Math.min(1.8, sensitivity));
  return calibrated * (1 / clampedSens);
}

export function computeAdaptiveThreshold(
  mode: DetectionMode,
  sensitivity: number,
  recentAmplitudes: readonly number[],
  calibration?: CalibrationData
): number {
  const floor = computeBaseThreshold(mode, sensitivity, calibration);
  if (recentAmplitudes.length < 3) return floor;

  const med = median(recentAmplitudes.slice(-10));
  const adaptive = med * 0.4;
  const sensScale = 1 / Math.max(0.7, Math.min(1.6, sensitivity));
  return Math.max(floor, adaptive * sensScale);
}

export function evaluatePeriodicTriple(
  peaks: readonly PeakRecord[],
  sensitivity: number
): TripleEvaluation {
  if (peaks.length < 3) return { isValid: false };

  const p1 = peaks[peaks.length - 3];
  const p2 = peaks[peaks.length - 2];
  const p3 = peaks[peaks.length - 1];
  const d1 = p2.ts - p1.ts;
  const d2 = p3.ts - p2.ts;

  if (!isValidJumpInterval(d1) || !isValidJumpInterval(d2)) {
    return { isValid: false };
  }

  const mean = (d1 + d2) * 0.5;
  const variance = ((d1 - mean) ** 2 + (d2 - mean) ** 2) * 0.5;
  const cv = Math.sqrt(variance) / mean;
  const allowedCv = Math.max(0.2, Math.min(0.36, MAX_CV + (sensitivity - 1) * 0.05));

  if (cv > allowedCv) {
    return { isValid: false };
  }

  return {
    isValid: true,
    intervals: [d1, d2],
    cadence: Math.round(60_000 / mean),
  };
}
