import React from 'react';
import { JumpSet } from '../../../domain/workout/entities/WorkoutSession';
import { formatTimer } from '../../formatters/workoutFormatters';

interface SessionSetsListProps {
  sets: readonly JumpSet[];
}

export const SessionSetsList: React.FC<SessionSetsListProps> = ({ sets }) => {
  if (sets.length === 0) return null;

  return (
    <section className="rounded-3xl border border-[var(--border)] bg-[var(--surface)] p-6">
      <h2 className="font-display text-lg font-semibold text-[var(--text)]">
        Séries ({sets.length})
      </h2>
      <ul className="mt-3 divide-y divide-[var(--border)]">
        {sets.map((s, idx) => (
          <li key={s.id} className="py-3 flex items-center justify-between gap-4 text-sm">
            <span className="font-medium text-[var(--text)]">Série {idx + 1}</span>
            <div className="flex items-center gap-4 text-[var(--text-muted)]">
              <span className="font-mono-tabular">{s.jumps} pulos</span>
              <span className="font-mono-tabular font-semibold text-[var(--text)] w-14 text-right">
                {formatTimer(s.durationMs)}
              </span>
            </div>
          </li>
        ))}
      </ul>
    </section>
  );
};
