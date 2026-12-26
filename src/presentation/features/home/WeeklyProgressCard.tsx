import React, { useMemo } from 'react';
import { CheckCircle2, Mic, MicOff, Volume2, VolumeX } from 'lucide-react';
import { useSettingsStore } from '../../../application/stores/useSettingsStore';
import { useWorkoutHistoryStore } from '../../../application/stores/useWorkoutHistoryStore';
import { getWeeklyStats } from '../../../domain/workout/services/WorkoutStatsService';
import { formatDurationLabel, formatTimer } from '../../formatters/workoutFormatters';

export const WeeklyProgressCard: React.FC = () => {
  const sessions = useWorkoutHistoryStore((s) => s.sessions);
  const voiceEnabled = useSettingsStore((s) => s.settings.voiceEnabled);
  const soundEnabled = useSettingsStore((s) => s.settings.soundEnabled);
  const weeklyGoalDays = useSettingsStore((s) => s.settings.weeklyGoalDays);
  const toggleVoice = useSettingsStore((s) => s.toggleVoice);
  const toggleSound = useSettingsStore((s) => s.toggleSound);

  const weekly = useMemo(() => getWeeklyStats(sessions), [sessions]);
  const hitWeeklyGoal = weekly.activeDaysCount >= weeklyGoalDays;

  return (
    <div className="rounded-3xl border border-[var(--border)] bg-[var(--surface)] p-6 sm:p-8">
      <div className="flex items-center justify-between gap-3">
        <p className="text-sm font-medium text-[var(--text-muted)]">
          Tempo pulando nos últimos 7 dias
        </p>
        <div className="flex items-center gap-1 shrink-0">
          <button
            type="button"
            onClick={toggleVoice}
            className="inline-flex min-h-[42px] items-center gap-1.5 rounded-xl px-2.5 text-xs font-medium text-[var(--text-muted)] hover:bg-[var(--surface-subtle)] hover:text-[var(--text)] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            aria-label={voiceEnabled ? 'Desativar anúncios por voz' : 'Ativar anúncios por voz'}
          >
            {voiceEnabled ? (
              <Mic className="h-4 w-4 text-[var(--active)]" />
            ) : (
              <MicOff className="h-4 w-4" />
            )}
            <span className="hidden sm:inline">Voz</span>
          </button>
          <button
            type="button"
            onClick={toggleSound}
            className="inline-flex min-h-[42px] items-center gap-1.5 rounded-xl px-2.5 text-xs font-medium text-[var(--text-muted)] hover:bg-[var(--surface-subtle)] hover:text-[var(--text)] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            aria-label={soundEnabled ? 'Desativar bipes sonoros' : 'Ativar bipes sonoros'}
          >
            {soundEnabled ? (
              <Volume2 className="h-4 w-4 text-[var(--active)]" />
            ) : (
              <VolumeX className="h-4 w-4" />
            )}
            <span className="hidden sm:inline">Bipes</span>
          </button>
        </div>
      </div>

      <div className="mt-3 flex flex-wrap items-baseline gap-x-4 gap-y-2">
        <span className="font-mono-tabular text-6xl sm:text-7xl font-bold tracking-tight text-[var(--accent)] leading-none">
          {formatTimer(weekly.weeklyActiveMs)}
        </span>
      </div>

      <div className="mt-5 flex flex-wrap items-center gap-x-3 gap-y-1.5 text-sm text-[var(--text-muted)]">
        <span>
          <strong className="font-mono-tabular font-semibold text-[var(--text)]">
            {weekly.weeklySessions}
          </strong>{' '}
          {weekly.weeklySessions === 1 ? 'treino' : 'treinos'}
        </span>
        <span aria-hidden="true">·</span>
        <span>
          <strong className="font-mono-tabular font-semibold text-[var(--text)]">
            {weekly.weeklyJumps.toLocaleString('pt-BR')}
          </strong>{' '}
          pulos
        </span>
        <span aria-hidden="true">·</span>
        <span
          className={`inline-flex items-center gap-1 font-medium ${
            hitWeeklyGoal ? 'text-[var(--active)]' : 'text-[var(--text-muted)]'
          }`}
        >
          {hitWeeklyGoal ? <CheckCircle2 className="h-3.5 w-3.5 shrink-0" /> : null}
          <span>
            Meta:{' '}
            <strong className="font-mono-tabular text-[var(--text)]">
              {weekly.activeDaysCount}/{weeklyGoalDays}
            </strong>{' '}
            dias
          </span>
        </span>
      </div>

      <div className="mt-7 pt-6 border-t border-[var(--border)]">
        <div className="flex items-end justify-between gap-2 h-24">
          {weekly.buckets.map((bucket) => {
            const pct =
              bucket.activeMs > 0
                ? Math.max(12, Math.round((bucket.activeMs / weekly.maxBucketMs) * 100))
                : 6;
            return (
              <div
                key={bucket.dateKey}
                className="flex-1 flex flex-col items-center gap-2 h-full justify-end"
                title={`${formatDurationLabel(bucket.activeMs)} · ${bucket.jumps} pulos`}
              >
                <div className="w-full flex-1 flex items-end">
                  <div
                    className={`w-full rounded-lg transition-all duration-300 ${
                      bucket.activeMs > 0
                        ? bucket.isToday
                          ? 'bg-[var(--accent)]'
                          : 'bg-[var(--active)]'
                        : 'bg-[var(--surface-subtle)]'
                    }`}
                    style={{ height: `${pct}%` }}
                  />
                </div>
                <span
                  className={`text-xs font-medium font-mono-tabular ${
                    bucket.isToday
                      ? 'text-[var(--text)] font-semibold'
                      : 'text-[var(--text-muted)]'
                  }`}
                >
                  {bucket.label}
                </span>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
};
