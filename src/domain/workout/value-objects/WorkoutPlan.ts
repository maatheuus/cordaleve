import { clampInt, isRecord } from '../../shared/guards';

export type WorkoutPlanType = 'free' | 'goal' | 'hiit';

export type GoalMetric = 'time' | 'jumps';

export interface WorkoutPlan {
  type: WorkoutPlanType;
  goalMetric: GoalMetric;
  goalMinutes: number;
  goalJumps: number;
  hiitRounds: number;
  hiitWorkSec: number;
  hiitRestSec: number;
}

export interface WorkoutPlanPreset {
  id: string;
  label: string;
  subtitle: string;
  apply: Partial<WorkoutPlan> & { type: WorkoutPlanType };
}

export const PLAN_LIMITS = {
  goalMinutes: { min: 1, max: 90, step: 1 },
  goalJumps: { min: 50, max: 10000, step: 50 },
  hiitRounds: { min: 1, max: 20, step: 1 },
  hiitWorkSec: { min: 15, max: 600, step: 15 },
  hiitRestSec: { min: 10, max: 300, step: 5 },
} as const;

export const DEFAULT_WORKOUT_PLAN: WorkoutPlan = {
  type: 'free',
  goalMetric: 'time',
  goalMinutes: 10,
  goalJumps: 500,
  hiitRounds: 5,
  hiitWorkSec: 60,
  hiitRestSec: 30,
};

export const WORKOUT_PLAN_PRESETS: readonly WorkoutPlanPreset[] = [
  {
    id: 'warmup-3m',
    label: 'Aquecimento',
    subtitle: '3 min',
    apply: { type: 'goal', goalMetric: 'time', goalMinutes: 3 },
  },
  {
    id: 'sprint-500',
    label: '500 pulos',
    subtitle: 'Volume',
    apply: { type: 'goal', goalMetric: 'jumps', goalJumps: 500 },
  },
  {
    id: 'tabata',
    label: 'Tabata',
    subtitle: '8×20s/10s',
    apply: { type: 'hiit', hiitRounds: 8, hiitWorkSec: 20, hiitRestSec: 10 },
  },
  {
    id: 'hiit-classic',
    label: 'HIIT Clássico',
    subtitle: '5×1m/30s',
    apply: { type: 'hiit', hiitRounds: 5, hiitWorkSec: 60, hiitRestSec: 30 },
  },
  {
    id: 'endurance-15m',
    label: 'Endurance',
    subtitle: '15 min',
    apply: { type: 'goal', goalMetric: 'time', goalMinutes: 15 },
  },
];

export function isPlanMatchingPreset(plan: WorkoutPlan, preset: WorkoutPlanPreset): boolean {
  if (plan.type !== preset.apply.type) return false;
  if (plan.type === 'goal') {
    if (plan.goalMetric !== preset.apply.goalMetric) return false;
    return plan.goalMetric === 'time'
      ? plan.goalMinutes === preset.apply.goalMinutes
      : plan.goalJumps === preset.apply.goalJumps;
  }
  if (plan.type === 'hiit') {
    return (
      plan.hiitRounds === preset.apply.hiitRounds &&
      plan.hiitWorkSec === preset.apply.hiitWorkSec &&
      plan.hiitRestSec === preset.apply.hiitRestSec
    );
  }
  return true;
}

export function isWorkoutPlanType(value: unknown): value is WorkoutPlanType {
  return value === 'free' || value === 'goal' || value === 'hiit';
}

export function isGoalMetric(value: unknown): value is GoalMetric {
  return value === 'time' || value === 'jumps';
}

export function sanitizeWorkoutPlan(raw: unknown): WorkoutPlan {
  if (!isRecord(raw)) {
    return { ...DEFAULT_WORKOUT_PLAN };
  }

  return {
    type: isWorkoutPlanType(raw.type) ? raw.type : DEFAULT_WORKOUT_PLAN.type,
    goalMetric: isGoalMetric(raw.goalMetric) ? raw.goalMetric : DEFAULT_WORKOUT_PLAN.goalMetric,
    goalMinutes: clampInt(
      raw.goalMinutes,
      PLAN_LIMITS.goalMinutes.min,
      PLAN_LIMITS.goalMinutes.max,
      DEFAULT_WORKOUT_PLAN.goalMinutes
    ),
    goalJumps: clampInt(
      raw.goalJumps,
      PLAN_LIMITS.goalJumps.min,
      PLAN_LIMITS.goalJumps.max,
      DEFAULT_WORKOUT_PLAN.goalJumps
    ),
    hiitRounds: clampInt(
      raw.hiitRounds,
      PLAN_LIMITS.hiitRounds.min,
      PLAN_LIMITS.hiitRounds.max,
      DEFAULT_WORKOUT_PLAN.hiitRounds
    ),
    hiitWorkSec: clampInt(
      raw.hiitWorkSec,
      PLAN_LIMITS.hiitWorkSec.min,
      PLAN_LIMITS.hiitWorkSec.max,
      DEFAULT_WORKOUT_PLAN.hiitWorkSec
    ),
    hiitRestSec: clampInt(
      raw.hiitRestSec,
      PLAN_LIMITS.hiitRestSec.min,
      PLAN_LIMITS.hiitRestSec.max,
      DEFAULT_WORKOUT_PLAN.hiitRestSec
    ),
  };
}

export function calculateGoalProgress(
  plan: WorkoutPlan,
  activeMs: number,
  estimatedJumps: number
): number {
  if (plan.type !== 'goal') return 0;
  const rawProgress =
    plan.goalMetric === 'time'
      ? activeMs / Math.max(1, plan.goalMinutes * 60_000)
      : estimatedJumps / Math.max(1, plan.goalJumps);
  return Math.min(1, Math.max(0, rawProgress));
}

export function isWorkoutGoalReached(
  plan: WorkoutPlan,
  activeMs: number,
  estimatedJumps: number
): boolean {
  if (plan.type !== 'goal') return false;
  return plan.goalMetric === 'time'
    ? activeMs >= plan.goalMinutes * 60_000
    : estimatedJumps >= plan.goalJumps;
}

export function calculateHiitTotalSeconds(plan: WorkoutPlan): number {
  return (
    plan.hiitRounds * plan.hiitWorkSec +
    Math.max(0, plan.hiitRounds - 1) * plan.hiitRestSec
  );
}
