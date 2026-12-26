import React, { useMemo } from 'react';
import { JumpSet } from '../../../domain/workout/entities/WorkoutSession';
import { analyzeSessionSets } from '../../../domain/workout/services/WorkoutStatsService';
import { formatTimer } from '../../formatters/workoutFormatters';

interface SessionSetsListProps {
  sets: readonly JumpSet[];
}

export const SessionSetsList: React.FC<SessionSetsListProps> = ({ sets }) => {
  const analysis = useMemo(() => analyzeSessionSets(sets), [sets]);

  if (analysis.items.length === 0) return null;

  const fatigueLabel =
    analysis.cadenceDropPct === null
      ? null
      : analysis.cadenceDropPct <= -8
        ? `Fadiga no final (${analysis.cadenceDropPct}% ppm)`
        : analysis.cadenceDropPct >= 6
          ? `Aceleração final (+${analysis.cadenceDropPct}% ppm)`
          : 'Ritmo consistente entre séries';

  return (
    <section className="rounded-3xl border border-[var(--border)] bg-[var(--surface)] p-6 space-y-4">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <h2 className="font-display text-lg font-semibold text-[var(--text)]">
          Séries ({analysis.items.length})
        </h2>
        {fatigueLabel ? (
          <span
            className={`text-xs font-medium ${
              analysis.cadenceDropPct !== null && analysis.cadenceDropPct <= -8
                ? 'text-[var(--paused)]'
                : 'text-[var(--active)]'
            }`}
          >
            {fatigueLabel}
          </span>
        ) : null}
      </div>

      <ul className="divide-y divide-[var(--border)]">
        {analysis.items.map((item) => (
          <li key={item.id} className="py-3 space-y-2 text-sm">
            <div className="flex items-center justify-between gap-3">
              <div className="flex items-center gap-2">
                <span className="font-medium text-[var(--text)]">Série {item.index}</span>
                {item.isLongest ? (
                  <span className="rounded-md bg-[var(--surface-subtle)] px-1.5 py-0.5 text-[10px] font-semibold text-[var(--accent)]">
                    Maior
                  </span>
                ) : null}
              </div>
              <div className="flex items-center gap-3 text-[var(--text-muted)]">
                {item.cadencePpm > 0 ? (
                  <span className="font-mono-tabular text-xs">{item.cadencePpm} ppm</span>
                ) : null}
                <span className="font-mono-tabular">{item.jumps} pulos</span>
                <span className="font-mono-tabular font-semibold text-[var(--text)] w-13 text-right">
                  {formatTimer(item.durationMs)}
                </span>
              </div>
            </div>

            {analysis.items.length > 1 ? (
              <div className="h-1.5 w-full rounded-full bg-[var(--surface-subtle)] overflow-hidden">
                <div
                  className={`h-full rounded-full ${
                    item.isLongest ? 'bg-[var(--accent)]' : 'bg-[var(--active)]'
                  }`}
                  style={{ width: `${Math.round(item.durationRatio * 100)}%` }}
                />
              </div>
            ) : null}
          </li>
        ))}
      </ul>
    </section>
  );
};
