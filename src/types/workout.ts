export type DetectionMode = 'camera' | 'pocket';

export type CameraFacing = 'user' | 'environment';

export type ThemeMode = 'dark' | 'light';

export type AppTab = 'home' | 'history' | 'settings';

export type AppScreen = 'main' | 'calibrate' | 'workout' | 'summary';

export type JumpState = 'idle' | 'jumping' | 'paused';

export type WorkoutPlanType = 'free' | 'goal' | 'hiit';

export type GoalMetric = 'time' | 'jumps';

export interface WorkoutPlan {
  type: WorkoutPlanType;
  goalMetric: GoalMetric;
  goalMinutes: number; // used when type === 'goal' && goalMetric === 'time'
  goalJumps: number; // used when type === 'goal' && goalMetric === 'jumps'
  hiitRounds: number; // number of rounds
  hiitWorkSec: number; // active jumping seconds per round
  hiitRestSec: number; // rest seconds between rounds
}

export interface JumpSet {
  id: string;
  startedAt: number;
  endedAt: number;
  durationMs: number;
  jumps: number;
}

export interface WorkoutSession {
  id: string;
  startedAt: number;
  endedAt: number;
  mode: DetectionMode;
  activeMs: number;
  elapsedMs: number;
  estimatedJumps: number;
  avgCadence: number;
  longestSetMs: number;
  pausesCount: number;
  sets: JumpSet[];
  plan?: WorkoutPlan;
  completedPlan?: boolean;
  note?: string;
}

export interface CalibrationData {
  baseAmplitude: number;
  referenceCadence: number;
  calibratedAt: number;
}

export type HandGesture = 'none' | 'open' | 'fist';

export interface AppSettings {
  theme: ThemeMode;
  mode: DetectionMode;
  cameraFacing: CameraFacing;
  pocketCountdownSec: number; // 0, 5, or 10 seconds before pocket detection starts
  sensitivity: number; // 0.5 (low/strict) to 1.8 (high/sensitive)
  soundEnabled: boolean;
  voiceEnabled: boolean;
  handGesturesEnabled: boolean; // optional MediaPipe hand open/fist lock in camera mode
  showDiagnosticsDefault: boolean;
  plan: WorkoutPlan;
  calibration: Partial<Record<DetectionMode, CalibrationData>>;
}

export interface ActiveCheckpoint {
  startedAt: number;
  updatedAt: number;
  mode: DetectionMode;
  activeMs: number;
  estimatedJumps: number;
  pausesCount: number;
  longestSetMs: number;
  sets: JumpSet[];
  plan?: WorkoutPlan;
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
  rejectedReason: 'none' | 'still' | 'shake' | 'drift' | 'below_threshold';
}

export interface EngineSnapshot {
  state: JumpState;
  manualHold: boolean;
  activeMs: number;
  currentSetMs: number;
  currentSetJumps: number;
  estimatedJumps: number;
  currentCadence: number;
  avgCadence: number;
  longestSetMs: number;
  pausesCount: number;
  sets: JumpSet[];
  lastSignalLevel: number; // 0..1 normalized for lightweight visualizer
  lastPeakAt: number;
  motionStatus: 'ok' | 'still' | 'shake' | 'drift';
  diagnostics: EngineDiagnostics;
}

export interface JumpEngineCallbacks {
  onStateChange?: (next: JumpState, prev: JumpState) => void;
  onJump?: (totalJumps: number, cadence: number) => void;
  onSetComplete?: (set: JumpSet) => void;
}
