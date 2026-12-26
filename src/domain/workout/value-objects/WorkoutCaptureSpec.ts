import { ThemeMode } from '../../settings/AppSettings';
import { sanitizeNote } from '../../shared/guards';
import { JumpSet, WorkoutSession } from '../entities/WorkoutSession';

export type CaptureAspectRatio = '4:5' | '9:16';

export interface CaptureDimensions {
  width: number;
  height: number;
}

export const CAPTURE_DIMENSIONS: Record<CaptureAspectRatio, CaptureDimensions> = {
  '4:5': { width: 1080, height: 1350 },
  '9:16': { width: 1080, height: 1920 },
};

export interface WorkoutCaptureOptions {
  aspectRatio: CaptureAspectRatio;
  theme: ThemeMode;
}

export interface NormalizedCaptureSet {
  index: number;
  durationMs: number;
  jumps: number;
  ratio: number;
  isLongest: boolean;
}

export interface WorkoutCaptureViewModel {
  session: WorkoutSession;
  cleanNote?: string;
  estimatedKcal: number | null;
  hasPersonalRecord: boolean;
  showSetsComparison: boolean;
  featuredSets: NormalizedCaptureSet[];
  hiddenSetsCount: number;
}

const MAX_CHART_SETS = 10;

export function buildWorkoutCaptureViewModel(
  session: WorkoutSession,
  draftNote?: string,
  extra?: { estimatedKcal?: number | null; hasPersonalRecord?: boolean }
): WorkoutCaptureViewModel {
  const cleanNote = sanitizeNote(draftNote !== undefined ? draftNote : session.note, 220);

  // A per-set rhythm comparison only adds value when there are at least 2 sets to compare.
  const showSetsComparison = session.sets.length >= 2;
  const visibleSets: readonly JumpSet[] = showSetsComparison
    ? session.sets.slice(0, MAX_CHART_SETS)
    : [];
  const hiddenSetsCount = showSetsComparison
    ? Math.max(0, session.sets.length - visibleSets.length)
    : 0;

  let maxSetDuration = 1;
  let longestIndex = -1;
  visibleSets.forEach((s, idx) => {
    if (s.durationMs > maxSetDuration) {
      maxSetDuration = s.durationMs;
      longestIndex = idx;
    }
  });

  const featuredSets: NormalizedCaptureSet[] = visibleSets.map((s, idx) => ({
    index: idx + 1,
    durationMs: s.durationMs,
    jumps: s.jumps,
    ratio: Math.min(1, Math.max(0.14, s.durationMs / maxSetDuration)),
    isLongest: idx === longestIndex,
  }));

  return {
    session,
    cleanNote,
    estimatedKcal: extra?.estimatedKcal ?? null,
    hasPersonalRecord: Boolean(extra?.hasPersonalRecord),
    showSetsComparison,
    featuredSets,
    hiddenSetsCount,
  };
}

export function buildWorkoutCaptureFilename(
  startedAt: number,
  aspectRatio: CaptureAspectRatio
): string {
  const datePart = new Date(startedAt).toISOString().slice(0, 10).replace(/[^0-9-]/g, '');
  const ratioTag = aspectRatio === '9:16' ? 'stories' : 'card';
  return `cordaleve-treino-${datePart}-${ratioTag}.png`;
}
