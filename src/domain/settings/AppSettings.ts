import {
  CalibrationData,
  CameraFacing,
  DetectionMode,
  isCameraFacing,
  isDetectionMode,
  sanitizeCalibrationData,
} from '../detection/types';
import { clampNumber, isRecord, toBoolean } from '../shared/guards';
import {
  DEFAULT_WORKOUT_PLAN,
  sanitizeWorkoutPlan,
  WorkoutPlan,
} from '../workout/value-objects/WorkoutPlan';

export type ThemeMode = 'dark' | 'light';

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
    plan: sanitizeWorkoutPlan(raw.plan),
    calibration: sanitizeCalibrationMap(raw.calibration),
  };
}
