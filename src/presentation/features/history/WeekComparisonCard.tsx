import React from 'react';
import { Minus, TrendingDown, TrendingUp } from 'lucide-react';
import { WeekComparison } from '../../../domain/workout/services/WorkoutStatsService';
import { formatDurationLabel, formatTimer } from '../../formatters/workoutFormatters';

interface WeekComparisonCardProps {
  comparison: WeekComparison;
}

const DeltaText: React.FC<{ value: number | null; suffix?: string }> = ({
  value,
  suffix = '%',
}) => {
  if (value === null) {
    return <span className="text-xs text-[var(--text-muted)]">Sem base anterior</span>;
  }
  if (value > 0) {
    return (
      <span className="inline-flex items-center gap-1 text-xs font-semibold text-[var(--active)]">
        <TrendingUp className="h-3.5 w-3.5" />+{value}
        {suffix} vs. sem. passada
      </span>
    );
  }
  if (value < 0) {
    return (
      <span className="inline-flex items-center gap-1 text-xs font-semibold text-[var(--paused)]">
        <TrendingDown className="h-3.5 w-3.5" />
        {value}
        {suffix} vs. sem. passada
      </span>
    );
  }
  return (
    <span className="inline-flex items-center gap-1 text-xs font-medium text-[var(--text-muted)]">
      <Minus className="h-3.5 w-3.5" />
      Igual à sem. passada
    </span>
  );
};

export const WeekComparisonCard: React.FC<WeekComparisonCardProps> = ({ comparison }) => (
  <section className="rounded-3xl border border-[var(--border)] bg-[var(--surface)] p-6 space-y-6">
    <div className="flex flex-col sm:flex-row sm:items-baseline justify-between gap-2">
      <h2 className="font-display text-lg font-semibold text-[var(--text)]">
        Evolução entre semanas
      </h2>
      <p className="text-xs text-[var(--text-muted)]">Esta semana comparada à anterior</p>
    </div>

    <div className="grid grid-cols-2 lg:grid-cols-4 gap-5">
      <div className="space-y-1">
        <p className="text-xs text-[var(--text-muted)]">Tempo pulando</p>
        <p className="font-mono-tabular text-2xl font-bold text-[var(--text)]">
          {formatTimer(comparison.current.activeMs)}
        </p>
        <DeltaText value={comparison.activeDeltaPct} />
      </div>

      <div className="space-y-1">
        <p className="text-xs text-[var(--text-muted)]">Pulos estimados</p>
        <p className="font-mono-tabular text-2xl font-bold text-[var(--text)]">
          {comparison.current.jumps.toLocaleString('pt-BR')}
        </p>
        <DeltaText value={comparison.jumpsDeltaPct} />
      </div>

      <div className="space-y-1">
        <p className="text-xs text-[var(--text-muted)]">Treinos</p>
        <p className="font-mono-tabular text-2xl font-bold text-[var(--text)]">
          {comparison.current.sessionsCount}
        </p>
        <DeltaText
          value={comparison.previous.sessionsCount > 0 ? comparison.sessionsDelta : null}
          suffix=""
        />
      </div>

      <div className="space-y-1">
        <p className="text-xs text-[var(--text-muted)]">Cadência média</p>
        <p className="font-mono-tabular text-2xl font-bold text-[var(--text)]">
          {comparison.current.avgCadence > 0 ? `${comparison.current.avgCadence}` : '—'}
        </p>
        <DeltaText
          value={comparison.previous.avgCadence > 0 ? comparison.cadenceDelta : null}
          suffix=" ppm"
        />
      </div>
    </div>

    <div className="pt-4 border-t border-[var(--border)]">
      <p className="text-xs font-medium text-[var(--text-muted)] mb-3">
        Últimas 4 semanas (tempo ativo)
      </p>
      <div className="grid grid-cols-4 gap-3 items-end h-28">
        {comparison.weeks.map((week) => {
          const pct =
            week.activeMs > 0
              ? Math.max(12, Math.round((week.activeMs / comparison.maxWeekMs) * 100))
              : 6;
          return (
            <div
              key={week.label}
              className="flex flex-col items-center justify-end h-full gap-1.5"
            >
              <span className="font-mono-tabular text-[11px] font-medium text-[var(--text-muted)]">
                {week.activeMs > 0 ? formatDurationLabel(week.activeMs) : '0s'}
              </span>
              <div className="w-full flex-1 flex items-end">
                <div
                  className={`w-full rounded-xl transition-all duration-300 ${
                    week.activeMs > 0
                      ? week.isCurrent
                        ? 'bg-[var(--accent)]'
                        : 'bg-[var(--active)]'
                      : 'bg-[var(--surface-subtle)]'
                  }`}
                  style={{ height: `${pct}%` }}
                />
              </div>
              <span
                className={`text-xs ${
                  week.isCurrent
                    ? 'font-semibold text-[var(--text)]'
                    : 'text-[var(--text-muted)]'
                }`}
              >
                {week.label}
              </span>
            </div>
          );
        })}
      </div>
    </div>
  </section>
);
