import {
  CalibrationData,
  CameraFacing,
  DetectionMode,
  isCameraFacing,
  isDetectionMode,
  sanitizeCalibrationData,
} from '../detection/types';
import { clampInt, clampNumber, isFiniteNumber, isRecord, toBoolean } from '../shared/guards';
import {
  DEFAULT_WORKOUT_PLAN,
  sanitizeWorkoutPlan,
  WorkoutPlan,
} from '../workout/value-objects/WorkoutPlan';

export type ThemeMode = 'dark' | 'light';

export const PACER_BPM_OPTIONS = [0, 110, 130, 150, 170] as const;
export type PacerBpmOption = (typeof PACER_BPM_OPTIONS)[number];

export const WEEKLY_GOAL_DAYS_OPTIONS = [2, 3, 4, 5, 6, 7] as const;

export const WEIGHT_KG_LIMITS = {
  min: 30,
  max: 250,
} as const;

export interface AppSettings {
  theme: ThemeMode;
  mode: DetectionMode;
  cameraFacing: CameraFacing;
  pocketCountdownSec: number;
  sensitivity: number;
  soundEnabled: boolean;
  voiceEnabled: boolean;
  handGesturesEnabled: boolean;
  showDiagnosticsDefault: boolean;
  pacerBpm: number; // 0 = disabled, otherwise target jumps/min metronome
  weeklyGoalDays: number; // 1..7 active days target over rolling 7 days
  weightKg: number | null; // optional local-only weight for MET calorie estimation
  plan: WorkoutPlan;
  calibration: Partial<Record<DetectionMode, CalibrationData>>;
}

export const SENSITIVITY_LIMITS = {
  min: 0.5,
  max: 1.8,
  step: 0.05,
} as const;

export const SENSITIVITY_PRESETS = [
  { label: 'Baixa', value: 0.7 },
  { label: 'Equilibrada', value: 1.0 },
  { label: 'Alta', value: 1.45 },
] as const;

export const POCKET_COUNTDOWN_OPTIONS = [0, 5, 10] as const;

export const DEFAULT_SETTINGS: AppSettings = {
  theme: 'dark',
  mode: 'camera',
  cameraFacing: 'user',
  pocketCountdownSec: 5,
  sensitivity: 1.0,
  soundEnabled: true,
  voiceEnabled: true,
  handGesturesEnabled: false,
  showDiagnosticsDefault: false,
  pacerBpm: 0,
  weeklyGoalDays: 4,
  weightKg: null,
  plan: DEFAULT_WORKOUT_PLAN,
  calibration: {},
};

export function isThemeMode(value: unknown): value is ThemeMode {
  return value === 'dark' || value === 'light';
}

function sanitizePocketCountdown(value: unknown): number {
  if (value === 0 || value === 5 || value === 10) {
    return value;
  }
  return DEFAULT_SETTINGS.pocketCountdownSec;
}

function sanitizePacerBpm(value: unknown): number {
  if (!isFiniteNumber(value) || value <= 0) return 0;
  return clampInt(value, 80, 220, 0);
}

function sanitizeWeightKg(value: unknown): number | null {
  if (value === null || value === undefined || value === '') return null;
  if (!isFiniteNumber(value) || value <= 0) return null;
  return Number(clampNumber(value, WEIGHT_KG_LIMITS.min, WEIGHT_KG_LIMITS.max, 70).toFixed(1));
}

function sanitizeCalibrationMap(
  raw: unknown
): Partial<Record<DetectionMode, CalibrationData>> {
  if (!isRecord(raw)) return {};
  const result: Partial<Record<DetectionMode, CalibrationData>> = {};
  const cameraCal = sanitizeCalibrationData(raw.camera);
  const pocketCal = sanitizeCalibrationData(raw.pocket);
  if (cameraCal) result.camera = cameraCal;
  if (pocketCal) result.pocket = pocketCal;
  return result;
}

export function sanitizeAppSettings(
  raw: unknown,
  fallbackTheme?: unknown
): AppSettings {
  const safeFallbackTheme: ThemeMode = isThemeMode(fallbackTheme)
    ? fallbackTheme
    : DEFAULT_SETTINGS.theme;

  if (!isRecord(raw)) {
    return {
      ...DEFAULT_SETTINGS,
      theme: safeFallbackTheme,
      plan: { ...DEFAULT_WORKOUT_PLAN },
      calibration: {},
    };
  }

  return {
    theme: isThemeMode(raw.theme) ? raw.theme : safeFallbackTheme,
    mode: isDetectionMode(raw.mode) ? raw.mode : DEFAULT_SETTINGS.mode,
    cameraFacing: isCameraFacing(raw.cameraFacing)
      ? raw.cameraFacing
      : DEFAULT_SETTINGS.cameraFacing,
    pocketCountdownSec: sanitizePocketCountdown(raw.pocketCountdownSec),
    sensitivity: Number(
      clampNumber(
        raw.sensitivity,
        SENSITIVITY_LIMITS.min,
        SENSITIVITY_LIMITS.max,
        DEFAULT_SETTINGS.sensitivity
      ).toFixed(2)
    ),
    soundEnabled: toBoolean(raw.soundEnabled, DEFAULT_SETTINGS.soundEnabled),
    voiceEnabled: toBoolean(raw.voiceEnabled, DEFAULT_SETTINGS.voiceEnabled),
    handGesturesEnabled: toBoolean(
      raw.handGesturesEnabled,
      DEFAULT_SETTINGS.handGesturesEnabled
    ),
    showDiagnosticsDefault: toBoolean(
      raw.showDiagnosticsDefault,
      DEFAULT_SETTINGS.showDiagnosticsDefault
    ),
    pacerBpm: sanitizePacerBpm(raw.pacerBpm),
    weeklyGoalDays: clampInt(raw.weeklyGoalDays, 1, 7, DEFAULT_SETTINGS.weeklyGoalDays),
    weightKg: sanitizeWeightKg(raw.weightKg),
    plan: sanitizeWorkoutPlan(raw.plan),
    calibration: sanitizeCalibrationMap(raw.calibration),
  };
}
