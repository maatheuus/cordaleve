import { DetectionMode, isDetectionMode } from '../../detection/types';
import {
  clampInt,
  generateEntityId,
  isFiniteNumber,
  isRecord,
  sanitizeId,
  sanitizeNote,
} from '../../shared/guards';
import { sanitizeWorkoutPlan, WorkoutPlan } from '../value-objects/WorkoutPlan';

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

const MAX_SETS_PER_SESSION = 500;
const MAX_DURATION_MS = 24 * 60 * 60 * 1000; // 24 hours ceiling

export function hasMeaningfulActivity(activeMs: number, estimatedJumps: number): boolean {
  return activeMs > 0 || estimatedJumps > 0;
}

export function createJumpSet(params: {
  startedAt: number;
  endedAt: number;
  durationMs: number;
  jumps: number;
}): JumpSet {
  return {
    id: generateEntityId('set'),
    startedAt: Math.round(params.startedAt),
    endedAt: Math.round(params.endedAt),
    durationMs: Math.max(0, Math.round(params.durationMs)),
    jumps: Math.max(0, Math.round(params.jumps)),
  };
}

export function createWorkoutSession(params: {
  startedAt: number;
  endedAt: number;
  mode: DetectionMode;
  activeMs: number;
  estimatedJumps: number;
  avgCadence: number;
  longestSetMs: number;
  pausesCount: number;
  sets: JumpSet[];
  plan: WorkoutPlan;
  completedPlan: boolean;
}): WorkoutSession {
  const activeMs = Math.max(0, Math.round(params.activeMs));
  const elapsedMs = Math.max(activeMs, Math.round(params.endedAt - params.startedAt));

  return {
    id: generateEntityId('session'),
    startedAt: params.startedAt,
    endedAt: params.endedAt,
    mode: params.mode,
    activeMs,
    elapsedMs,
    estimatedJumps: Math.max(0, Math.round(params.estimatedJumps)),
    avgCadence: Math.max(0, Math.round(params.avgCadence)),
    longestSetMs: Math.max(0, Math.round(params.longestSetMs)),
    pausesCount: Math.max(0, Math.round(params.pausesCount)),
    sets: [...params.sets],
    plan: { ...params.plan },
    completedPlan: params.completedPlan,
  };
}

export function sanitizeJumpSet(raw: unknown): JumpSet | null {
  if (!isRecord(raw)) return null;
  if (!isFiniteNumber(raw.startedAt) || raw.startedAt <= 0) return null;

  const durationMs = clampInt(raw.durationMs, 0, MAX_DURATION_MS, 0);
  const startedAt = Math.round(raw.startedAt);
  const endedAt = isFiniteNumber(raw.endedAt) && raw.endedAt >= startedAt
    ? Math.round(raw.endedAt)
    : startedAt + durationMs;

  return {
    id: sanitizeId(raw.id, 'set'),
    startedAt,
    endedAt,
    durationMs,
    jumps: clampInt(raw.jumps, 0, 100_000, 0),
  };
}

export function sanitizeWorkoutSession(raw: unknown): WorkoutSession | null {
  if (!isRecord(raw)) return null;
  if (!isFiniteNumber(raw.startedAt) || raw.startedAt <= 0) return null;

  const startedAt = Math.round(raw.startedAt);
  const activeMs = clampInt(raw.activeMs, 0, MAX_DURATION_MS, 0);
  const endedAt =
    isFiniteNumber(raw.endedAt) && raw.endedAt >= startedAt
      ? Math.round(raw.endedAt)
      : startedAt + activeMs;
  const elapsedMs = Math.max(
    activeMs,
    clampInt(raw.elapsedMs, 0, MAX_DURATION_MS, endedAt - startedAt)
  );

  const rawSets = Array.isArray(raw.sets) ? raw.sets.slice(0, MAX_SETS_PER_SESSION) : [];
  const sets = rawSets
    .map(sanitizeJumpSet)
    .filter((item): item is JumpSet => item !== null);

  return {
    id: sanitizeId(raw.id, 'session'),
    startedAt,
    endedAt,
    mode: isDetectionMode(raw.mode) ? raw.mode : 'camera',
    activeMs,
    elapsedMs,
    estimatedJumps: clampInt(raw.estimatedJumps, 0, 200_000, 0),
    avgCadence: clampInt(raw.avgCadence, 0, 500, 0),
    longestSetMs: clampInt(raw.longestSetMs, 0, MAX_DURATION_MS, 0),
    pausesCount: clampInt(raw.pausesCount, 0, 10_000, 0),
    sets,
    plan: raw.plan !== undefined ? sanitizeWorkoutPlan(raw.plan) : undefined,
    completedPlan: typeof raw.completedPlan === 'boolean' ? raw.completedPlan : undefined,
    note: sanitizeNote(raw.note),
  };
}

export function sanitizeCheckpoint(raw: unknown): ActiveCheckpoint | null {
  if (!isRecord(raw)) return null;
  if (!isFiniteNumber(raw.startedAt) || raw.startedAt <= 0) return null;

  const startedAt = Math.round(raw.startedAt);
  const updatedAt =
    isFiniteNumber(raw.updatedAt) && raw.updatedAt >= startedAt
      ? Math.round(raw.updatedAt)
      : startedAt;
  const activeMs = clampInt(raw.activeMs, 0, MAX_DURATION_MS, 0);
  const estimatedJumps = clampInt(raw.estimatedJumps, 0, 200_000, 0);

  if (!hasMeaningfulActivity(activeMs, estimatedJumps)) {
    return null;
  }

  const rawSets = Array.isArray(raw.sets) ? raw.sets.slice(0, MAX_SETS_PER_SESSION) : [];
  const sets = rawSets
    .map(sanitizeJumpSet)
    .filter((item): item is JumpSet => item !== null);

  return {
    startedAt,
    updatedAt,
    mode: isDetectionMode(raw.mode) ? raw.mode : 'camera',
    activeMs,
    estimatedJumps,
    pausesCount: clampInt(raw.pausesCount, 0, 10_000, 0),
    longestSetMs: clampInt(raw.longestSetMs, 0, MAX_DURATION_MS, 0),
    sets,
    plan: raw.plan !== undefined ? sanitizeWorkoutPlan(raw.plan) : undefined,
  };
}
