import { clampInt, clampNumber, isRecord } from '../shared/guards';

export type DetectionMode = 'camera' | 'pocket';

export type CameraFacing = 'user' | 'environment';

export type JumpState = 'idle' | 'jumping' | 'paused';

export type HandGesture = 'none' | 'open' | 'fist';

export type MotionStatus = 'ok' | 'still' | 'shake' | 'drift';

export type RejectedReason = 'none' | 'still' | 'shake' | 'drift' | 'below_threshold';

export interface CalibrationData {
  baseAmplitude: number;
  referenceCadence: number;
  calibratedAt: number;
}

export interface SignalPoint {
  ts: number;
  filtered: number;
  threshold: number;
  isPeak: boolean;
}

export interface EngineDiagnostics {
  samples: SignalPoint[];
  currentThreshold: number;
  lastAmplitude: number;
  movingRatio: number;
  centroidXSpan: number;
  acceptedPeaks: number;
  rejectedReason: RejectedReason;
}

export interface MotionSample {
  nowPerf: number;
  value: number | null;
  centroidX?: number;
  movingRatio?: number;
  status?: 'ok' | 'still' | 'shake';
}

export const EMPTY_DIAGNOSTICS: EngineDiagnostics = {
  samples: [],
  currentThreshold: 0.035,
  lastAmplitude: 0,
  movingRatio: 0,
  centroidXSpan: 0,
  acceptedPeaks: 0,
  rejectedReason: 'still',
};

export function isDetectionMode(value: unknown): value is DetectionMode {
  return value === 'camera' || value === 'pocket';
}

export function isCameraFacing(value: unknown): value is CameraFacing {
  return value === 'user' || value === 'environment';
}

export function sanitizeCalibrationData(raw: unknown): CalibrationData | null {
  if (!isRecord(raw)) return null;
  const baseAmplitude = clampNumber(raw.baseAmplitude, 0.005, 10, -1);
  const referenceCadence = clampInt(raw.referenceCadence, 40, 360, -1);
  const calibratedAt = clampInt(raw.calibratedAt, 1_500_000_000_000, 4_102_444_800_000, -1);

  if (baseAmplitude <= 0 || referenceCadence <= 0 || calibratedAt <= 0) {
    return null;
  }

  return {
    baseAmplitude: Number(baseAmplitude.toFixed(4)),
    referenceCadence,
    calibratedAt,
  };
}
