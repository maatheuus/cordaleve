import { WorkoutSession } from '../entities/WorkoutSession';

/**
 * Compendium of Physical Activities (Ainsworth et al.) MET values for rope skipping:
 * - < 100 jumps/min (slow pace): 8.8 METs
 * - 100..120 jumps/min (moderate/general pace): 11.8 METs
 * - > 120 jumps/min (fast pace): 12.3 METs
 */
export function resolveRopeSkippingMet(avgCadence: number): number {
  if (avgCadence <= 0) return 10.5;
  if (avgCadence < 100) return 8.8;
  if (avgCadence <= 120) return 11.8;
  return 12.3;
}

export function estimateActiveCalories(
  activeMs: number,
  avgCadence: number,
  weightKg: number | null
): number | null {
  if (weightKg === null || weightKg <= 0 || activeMs < 5000) {
    return null;
  }
  const met = resolveRopeSkippingMet(avgCadence);
  const hours = activeMs / 3_600_000;
  return Math.max(1, Math.round(met * weightKg * hours));
}

export function estimateSessionCalories(
  session: Pick<WorkoutSession, 'activeMs' | 'avgCadence'>,
  weightKg: number | null
): number | null {
  return estimateActiveCalories(session.activeMs, session.avgCadence, weightKg);
}
