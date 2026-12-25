import { WorkoutSession } from '../types/workout';

export function formatTimer(ms: number): string {
  const totalSec = Math.max(0, Math.floor(ms / 1000));
  const hours = Math.floor(totalSec / 3600);
  const mins = Math.floor((totalSec % 3600) / 60);
  const secs = totalSec % 60;
  if (hours > 0) {
    return `${hours}:${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
  }
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

export function formatDurationLabel(ms: number): string {
  const totalSec = Math.max(0, Math.floor(ms / 1000));
  if (totalSec < 60) return `${totalSec}s`;
  const mins = Math.floor(totalSec / 60);
  const secs = totalSec % 60;
  return secs > 0 ? `${mins}min ${String(secs).padStart(2, '0')}s` : `${mins}min`;
}

export function formatSessionDay(timestamp: number): string {
  const date = new Date(timestamp);
  const now = new Date();
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();
  const target = new Date(date.getFullYear(), date.getMonth(), date.getDate()).getTime();
  const diffDays = Math.round((today - target) / 86400000);

  if (diffDays === 0) return 'Hoje';
  if (diffDays === 1) return 'Ontem';
  const weekday = new Intl.DateTimeFormat('pt-BR', { weekday: 'long' }).format(date);
  const cap = weekday.charAt(0).toUpperCase() + weekday.slice(1).replace('-feira', '');
  if (diffDays < 7) return cap;
  return new Intl.DateTimeFormat('pt-BR', { day: '2-digit', month: 'short' }).format(date);
}

export function formatTimeOfDay(timestamp: number): string {
  return new Intl.DateTimeFormat('pt-BR', { hour: '2-digit', minute: '2-digit' }).format(
    new Date(timestamp)
  );
}

export interface DayBucket {
  label: string;
  dateKey: string;
  activeMs: number;
  jumps: number;
  isToday: boolean;
}

export function getWeeklyStats(sessions: WorkoutSession[]) {
  const now = new Date();
  const todayStart = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const buckets: DayBucket[] = [];
  const bucketMap = new Map<string, DayBucket>();

  const shortNames = ['D', 'S', 'T', 'Q', 'Q', 'S', 'S'];

  for (let i = 6; i >= 0; i--) {
    const d = new Date(todayStart);
    d.setDate(todayStart.getDate() - i);
    const key = `${d.getFullYear()}-${d.getMonth()}-${d.getDate()}`;
    const bucket: DayBucket = {
      label: shortNames[d.getDay()],
      dateKey: key,
      activeMs: 0,
      jumps: 0,
      isToday: i === 0,
    };
    buckets.push(bucket);
    bucketMap.set(key, bucket);
  }

  const weekStartMs = todayStart.getTime() - 6 * 86400000;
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

  return {
    weeklyActiveMs,
    weeklySessions,
    weeklyJumps,
    buckets,
    maxBucketMs: Math.max(60000, ...buckets.map((b) => b.activeMs)),
  };
}

export function sensitivityLabel(value: number): string {
  if (value <= 0.78) return 'Baixa';
  if (value <= 1.25) return 'Equilibrada';
  return 'Alta';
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

function getMondayStart(date: Date): number {
  const d = new Date(date.getFullYear(), date.getMonth(), date.getDate());
  const day = d.getDay();
  const diff = day === 0 ? -6 : 1 - day;
  d.setDate(d.getDate() + diff);
  return d.getTime();
}

export function getWeekComparison(sessions: WorkoutSession[]): WeekComparison {
  const thisMonday = getMondayStart(new Date());
  const weekMs = 7 * 86400000;
  const weeks: WeekBucket[] = [];

  for (let i = 3; i >= 0; i--) {
    const start = thisMonday - i * weekMs;
    const end = start + weekMs;
    const inWeek = sessions.filter((s) => s.startedAt >= start && s.startedAt < end);
    const activeMs = inWeek.reduce((acc, s) => acc + s.activeMs, 0);
    const jumps = inWeek.reduce((acc, s) => acc + s.estimatedJumps, 0);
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
      sessionsCount: inWeek.length,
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

  return {
    current,
    previous,
    weeks,
    maxWeekMs: Math.max(60000, ...weeks.map((w) => w.activeMs)),
    activeDeltaPct,
    jumpsDeltaPct,
    sessionsDelta: current.sessionsCount - previous.sessionsCount,
    cadenceDelta:
      current.avgCadence > 0 && previous.avgCadence > 0
        ? current.avgCadence - previous.avgCadence
        : 0,
  };
}

export function formatPlanSummary(plan?: {
  type: 'free' | 'goal' | 'hiit';
  goalMetric: 'time' | 'jumps';
  goalMinutes: number;
  goalJumps: number;
  hiitRounds: number;
  hiitWorkSec: number;
  hiitRestSec: number;
}): string {
  if (!plan || plan.type === 'free') return 'Livre';
  if (plan.type === 'goal') {
    return plan.goalMetric === 'time'
      ? `Meta ${plan.goalMinutes} min`
      : `Meta ${plan.goalJumps} pulos`;
  }
  const work = plan.hiitWorkSec >= 60 && plan.hiitWorkSec % 60 === 0
    ? `${plan.hiitWorkSec / 60}min`
    : `${plan.hiitWorkSec}s`;
  return `HIIT ${plan.hiitRounds}×${work} / ${plan.hiitRestSec}s`;
}
