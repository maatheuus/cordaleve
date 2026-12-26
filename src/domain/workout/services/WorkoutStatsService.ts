import { JumpSet, WorkoutSession } from '../entities/WorkoutSession';

const DAY_MS = 86_400_000;
const SHORT_WEEKDAYS = ['D', 'S', 'T', 'Q', 'Q', 'S', 'S'] as const;

export interface DayBucket {
  label: string;
  dateKey: string;
  activeMs: number;
  jumps: number;
  isToday: boolean;
}

export interface WeeklyStats {
  weeklyActiveMs: number;
  weeklySessions: number;
  weeklyJumps: number;
  activeDaysCount: number;
  buckets: DayBucket[];
  maxBucketMs: number;
}

export interface WeekBucket {
  label: string;
  activeMs: number;
  jumps: number;
  sessionsCount: number;
  avgCadence: number;
  isCurrent: boolean;
}

export interface WeekComparison {
  current: WeekBucket;
  previous: WeekBucket;
  weeks: WeekBucket[];
  maxWeekMs: number;
  activeDeltaPct: number | null;
  jumpsDeltaPct: number | null;
  sessionsDelta: number;
  cadenceDelta: number;
}

export interface SetAnalyticsItem {
  id: string;
  index: number;
  durationMs: number;
  jumps: number;
  cadencePpm: number;
  durationRatio: number;
  isLongest: boolean;
}

export interface SessionFatigueSummary {
  items: SetAnalyticsItem[];
  cadenceDropPct: number | null;
}

export function getWeeklyStats(
  sessions: readonly WorkoutSession[],
  now: Date = new Date()
): WeeklyStats {
  const todayStart = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const buckets: DayBucket[] = [];
  const bucketMap = new Map<string, DayBucket>();

  for (let i = 6; i >= 0; i--) {
    const d = new Date(todayStart);
    d.setDate(todayStart.getDate() - i);
    const key = `${d.getFullYear()}-${d.getMonth()}-${d.getDate()}`;
    const bucket: DayBucket = {
      label: SHORT_WEEKDAYS[d.getDay()],
      dateKey: key,
      activeMs: 0,
      jumps: 0,
      isToday: i === 0,
    };
    buckets.push(bucket);
    bucketMap.set(key, bucket);
  }

  const weekStartMs = todayStart.getTime() - 6 * DAY_MS;
  let weeklyActiveMs = 0;
  let weeklySessions = 0;
  let weeklyJumps = 0;

  for (const s of sessions) {
    if (s.startedAt >= weekStartMs) {
      weeklyActiveMs += s.activeMs;
      weeklySessions += 1;
      weeklyJumps += s.estimatedJumps;
      const d = new Date(s.startedAt);
      const key = `${d.getFullYear()}-${d.getMonth()}-${d.getDate()}`;
      const bucket = bucketMap.get(key);
      if (bucket) {
        bucket.activeMs += s.activeMs;
        bucket.jumps += s.estimatedJumps;
      }
    }
  }

  let maxBucketMs = 60_000;
  let activeDaysCount = 0;
  for (const b of buckets) {
    if (b.activeMs > maxBucketMs) maxBucketMs = b.activeMs;
    if (b.activeMs > 0 || b.jumps > 0) activeDaysCount += 1;
  }

  return {
    weeklyActiveMs,
    weeklySessions,
    weeklyJumps,
    activeDaysCount,
    buckets,
    maxBucketMs,
  };
}

function getMondayStart(date: Date): number {
  const d = new Date(date.getFullYear(), date.getMonth(), date.getDate());
  const day = d.getDay();
  const diff = day === 0 ? -6 : 1 - day;
  d.setDate(d.getDate() + diff);
  return d.getTime();
}

export function getWeekComparison(
  sessions: readonly WorkoutSession[],
  now: Date = new Date()
): WeekComparison {
  const thisMonday = getMondayStart(now);
  const weekMs = 7 * DAY_MS;
  const weeks: WeekBucket[] = [];

  for (let i = 3; i >= 0; i--) {
    const start = thisMonday - i * weekMs;
    const end = start + weekMs;
    let activeMs = 0;
    let jumps = 0;
    let sessionsCount = 0;

    for (const s of sessions) {
      if (s.startedAt >= start && s.startedAt < end) {
        activeMs += s.activeMs;
        jumps += s.estimatedJumps;
        sessionsCount += 1;
      }
    }

    const avgCadence =
      activeMs >= 3000 && jumps > 0 ? Math.round((jumps / (activeMs / 1000)) * 60) : 0;

    const startDate = new Date(start);
    const label =
      i === 0
        ? 'Esta'
        : i === 1
          ? 'Anterior'
          : new Intl.DateTimeFormat('pt-BR', { day: '2-digit', month: '2-digit' }).format(
              startDate
            );

    weeks.push({
      label,
      activeMs,
      jumps,
      sessionsCount,
      avgCadence,
      isCurrent: i === 0,
    });
  }

  const current = weeks[3];
  const previous = weeks[2];

  const activeDeltaPct =
    previous.activeMs > 0
      ? Math.round(((current.activeMs - previous.activeMs) / previous.activeMs) * 100)
      : null;
  const jumpsDeltaPct =
    previous.jumps > 0
      ? Math.round(((current.jumps - previous.jumps) / previous.jumps) * 100)
      : null;

  let maxWeekMs = 60_000;
  for (const w of weeks) {
    if (w.activeMs > maxWeekMs) maxWeekMs = w.activeMs;
  }

  return {
    current,
    previous,
    weeks,
    maxWeekMs,
    activeDeltaPct,
    jumpsDeltaPct,
    sessionsDelta: current.sessionsCount - previous.sessionsCount,
    cadenceDelta:
      current.avgCadence > 0 && previous.avgCadence > 0
        ? current.avgCadence - previous.avgCadence
        : 0,
  };
}

export function calculateSessionsTotals(sessions: readonly WorkoutSession[]): {
  activeMs: number;
  jumps: number;
  count: number;
} {
  let activeMs = 0;
  let jumps = 0;
  for (const s of sessions) {
    activeMs += s.activeMs;
    jumps += s.estimatedJumps;
  }
  return {
    activeMs,
    jumps,
    count: sessions.length,
  };
}

export function analyzeSessionSets(sets: readonly JumpSet[]): SessionFatigueSummary {
  if (sets.length === 0) {
    return { items: [], cadenceDropPct: null };
  }

  let maxDuration = 1;
  let longestIdx = 0;
  sets.forEach((s, idx) => {
    if (s.durationMs > maxDuration) {
      maxDuration = s.durationMs;
      longestIdx = idx;
    }
  });

  const items: SetAnalyticsItem[] = sets.map((s, idx) => ({
    id: s.id,
    index: idx + 1,
    durationMs: s.durationMs,
    jumps: s.jumps,
    cadencePpm:
      s.durationMs >= 2000 && s.jumps > 0
        ? Math.round((s.jumps / (s.durationMs / 1000)) * 60)
        : 0,
    durationRatio: Math.min(1, Math.max(0.08, s.durationMs / maxDuration)),
    isLongest: idx === longestIdx && sets.length > 1,
  }));

  let cadenceDropPct: number | null = null;
  if (items.length >= 3) {
    const valid = items.filter((i) => i.cadencePpm > 0);
    if (valid.length >= 3) {
      const first = valid[0].cadencePpm;
      const last = valid[valid.length - 1].cadencePpm;
      if (first > 0) {
        cadenceDropPct = Math.round(((last - first) / first) * 100);
      }
    }
  }

  return { items, cadenceDropPct };
}
