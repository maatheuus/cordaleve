import { WorkoutSession } from '../entities/WorkoutSession';

export type PersonalRecordType =
  | 'most_jumps'
  | 'longest_set'
  | 'longest_active_time'
  | 'best_cadence';

export interface PersonalRecordBadge {
  type: PersonalRecordType;
  label: string;
}

const MIN_JUMPS_FOR_PR = 25;
const MIN_SET_MS_FOR_PR = 15_000;
const MIN_ACTIVE_MS_FOR_PR = 30_000;
const MIN_ACTIVE_MS_FOR_CADENCE_PR = 45_000;

/**
 * Evaluates whether `target` beat the user's prior records (strictly comparing
 * against sessions recorded before `target.startedAt`).
 */
export function evaluateSessionPersonalRecords(
  target: WorkoutSession,
  allSessions: readonly WorkoutSession[]
): PersonalRecordBadge[] {
  const priorSessions = allSessions.filter(
    (s) => s.id !== target.id && s.startedAt < target.startedAt
  );

  if (priorSessions.length === 0) {
    return [];
  }

  let prevMaxJumps = 0;
  let prevMaxSetMs = 0;
  let prevMaxActiveMs = 0;
  let prevBestCadence = 0;

  for (const s of priorSessions) {
    if (s.estimatedJumps > prevMaxJumps) prevMaxJumps = s.estimatedJumps;
    if (s.longestSetMs > prevMaxSetMs) prevMaxSetMs = s.longestSetMs;
    if (s.activeMs > prevMaxActiveMs) prevMaxActiveMs = s.activeMs;
    if (s.activeMs >= MIN_ACTIVE_MS_FOR_CADENCE_PR && s.avgCadence > prevBestCadence) {
      prevBestCadence = s.avgCadence;
    }
  }

  const badges: PersonalRecordBadge[] = [];

  if (target.estimatedJumps >= MIN_JUMPS_FOR_PR && target.estimatedJumps > prevMaxJumps) {
    badges.push({ type: 'most_jumps', label: 'Recorde de pulos' });
  }

  if (target.longestSetMs >= MIN_SET_MS_FOR_PR && target.longestSetMs > prevMaxSetMs) {
    badges.push({ type: 'longest_set', label: 'Recorde de maior série' });
  }

  if (target.activeMs >= MIN_ACTIVE_MS_FOR_PR && target.activeMs > prevMaxActiveMs) {
    badges.push({ type: 'longest_active_time', label: 'Recorde de tempo ativo' });
  }

  if (
    target.activeMs >= MIN_ACTIVE_MS_FOR_CADENCE_PR &&
    prevBestCadence > 0 &&
    target.avgCadence > prevBestCadence
  ) {
    badges.push({ type: 'best_cadence', label: 'Recorde de cadência' });
  }

  return badges;
}
