import { create } from 'zustand';
import {
  CalibrationData,
  CameraFacing,
  DetectionMode,
  sanitizeCalibrationData,
} from '../../domain/detection/types';
import {
  AppSettings,
  PACER_BPM_OPTIONS,
  sanitizeAppSettings,
  ThemeMode,
} from '../../domain/settings/AppSettings';
import {
  sanitizeWorkoutPlan,
  WorkoutPlan,
} from '../../domain/workout/value-objects/WorkoutPlan';
import { localStorageSettingsRepository } from '../../infrastructure/storage/LocalStorageSettingsRepository';
import { applyThemeToDocument } from '../../infrastructure/theme/themeDomAdapter';

interface SettingsStoreState {
  settings: AppSettings;
  setTheme: (theme: ThemeMode) => void;
  toggleTheme: () => void;
  setMode: (mode: DetectionMode) => void;
  setCameraFacing: (cameraFacing: CameraFacing) => void;
  toggleCameraFacing: () => void;
  setPocketCountdown: (pocketCountdownSec: number) => void;
  setSensitivity: (sensitivity: number) => void;
  toggleSound: () => void;
  toggleVoice: () => void;
  toggleHandGestures: () => void;
  toggleDiagnosticsDefault: () => void;
  setPacerBpm: (pacerBpm: number) => void;
  cyclePacerBpm: () => void;
  setWeeklyGoalDays: (weeklyGoalDays: number) => void;
  setWeightKg: (weightKg: number | null) => void;
  setPlan: (plan: WorkoutPlan) => void;
  saveCalibration: (mode: DetectionMode, data: CalibrationData) => void;
  clearCalibration: (mode: DetectionMode) => void;
}

function persistAndSync(next: AppSettings): AppSettings {
  const sanitized = sanitizeAppSettings(next, next.theme);
  applyThemeToDocument(sanitized.theme);
  localStorageSettingsRepository.save(sanitized);
  return sanitized;
}

const initialSettings = (() => {
  const loaded = localStorageSettingsRepository.load();
  applyThemeToDocument(loaded.theme);
  return loaded;
})();

export const useSettingsStore = create<SettingsStoreState>((set) => ({
  settings: initialSettings,

  setTheme: (theme) =>
    set((state) => ({
      settings: persistAndSync({ ...state.settings, theme }),
    })),

  toggleTheme: () =>
    set((state) => ({
      settings: persistAndSync({
        ...state.settings,
        theme: state.settings.theme === 'dark' ? 'light' : 'dark',
      }),
    })),

  setMode: (mode) =>
    set((state) => ({
      settings: persistAndSync({ ...state.settings, mode }),
    })),

  setCameraFacing: (cameraFacing) =>
    set((state) => ({
      settings: persistAndSync({ ...state.settings, cameraFacing }),
    })),

  toggleCameraFacing: () =>
    set((state) => ({
      settings: persistAndSync({
        ...state.settings,
        cameraFacing: state.settings.cameraFacing === 'user' ? 'environment' : 'user',
      }),
    })),

  setPocketCountdown: (pocketCountdownSec) =>
    set((state) => ({
      settings: persistAndSync({ ...state.settings, pocketCountdownSec }),
    })),

  setSensitivity: (sensitivity) =>
    set((state) => ({
      settings: persistAndSync({ ...state.settings, sensitivity }),
    })),

  toggleSound: () =>
    set((state) => ({
      settings: persistAndSync({
        ...state.settings,
        soundEnabled: !state.settings.soundEnabled,
      }),
    })),

  toggleVoice: () =>
    set((state) => ({
      settings: persistAndSync({
        ...state.settings,
        voiceEnabled: !state.settings.voiceEnabled,
      }),
    })),

  toggleHandGestures: () =>
    set((state) => ({
      settings: persistAndSync({
        ...state.settings,
        handGesturesEnabled: !state.settings.handGesturesEnabled,
      }),
    })),

  toggleDiagnosticsDefault: () =>
    set((state) => ({
      settings: persistAndSync({
        ...state.settings,
        showDiagnosticsDefault: !state.settings.showDiagnosticsDefault,
      }),
    })),

  setPacerBpm: (pacerBpm) =>
    set((state) => ({
      settings: persistAndSync({ ...state.settings, pacerBpm }),
    })),

  cyclePacerBpm: () =>
    set((state) => {
      const currentIdx = PACER_BPM_OPTIONS.indexOf(
        state.settings.pacerBpm as (typeof PACER_BPM_OPTIONS)[number]
      );
      const nextBpm =
        currentIdx === -1
          ? PACER_BPM_OPTIONS[1]
          : PACER_BPM_OPTIONS[(currentIdx + 1) % PACER_BPM_OPTIONS.length];
      return {
        settings: persistAndSync({ ...state.settings, pacerBpm: nextBpm }),
      };
    }),

  setWeeklyGoalDays: (weeklyGoalDays) =>
    set((state) => ({
      settings: persistAndSync({ ...state.settings, weeklyGoalDays }),
    })),

  setWeightKg: (weightKg) =>
    set((state) => ({
      settings: persistAndSync({ ...state.settings, weightKg }),
    })),

  setPlan: (plan) =>
    set((state) => ({
      settings: persistAndSync({
        ...state.settings,
        plan: sanitizeWorkoutPlan(plan),
      }),
    })),

  saveCalibration: (mode, data) =>
    set((state) => {
      const cleanCal = sanitizeCalibrationData(data);
      if (!cleanCal) return state;
      return {
        settings: persistAndSync({
          ...state.settings,
          mode,
          calibration: {
            ...state.settings.calibration,
            [mode]: cleanCal,
          },
        }),
      };
    }),

  clearCalibration: (mode) =>
    set((state) => {
      const nextCalibration = { ...state.settings.calibration };
      delete nextCalibration[mode];
      return {
        settings: persistAndSync({
          ...state.settings,
          calibration: nextCalibration,
        }),
      };
    }),
}));
