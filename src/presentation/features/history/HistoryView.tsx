import React, { useMemo } from 'react';
import {
  HistoryFilterMode,
  useNavigationStore,
} from '../../../application/stores/useNavigationStore';
import { useWorkoutHistoryStore } from '../../../application/stores/useWorkoutHistoryStore';
import {
  calculateSessionsTotals,
  getWeekComparison,
} from '../../../domain/workout/services/WorkoutStatsService';
import { formatDurationLabel } from '../../formatters/workoutFormatters';
import { SessionHistoryList } from './SessionHistoryList';
import { WeekComparisonCard } from './WeekComparisonCard';

const FILTER_OPTIONS: ReadonlyArray<{ id: HistoryFilterMode; label: string }> = [
  { id: 'all', label: 'Todos' },
  { id: 'camera', label: 'Câmera' },
  { id: 'pocket', label: 'Bolso' },
];

export const HistoryView: React.FC = () => {
  const sessions = useWorkoutHistoryStore((s) => s.sessions);
  const route = useNavigationStore((s) => s.route);
  const setHistoryFilter = useNavigationStore((s) => s.setHistoryFilter);
  const openSessionSummary = useNavigationStore((s) => s.openSessionSummary);
  const startNewWorkout = useNavigationStore((s) => s.startNewWorkout);

  const filter: HistoryFilterMode = route.kind === 'history' ? route.filter : 'all';

  const filtered = useMemo(
    () => (filter === 'all' ? sessions : sessions.filter((s) => s.mode === filter)),
    [filter, sessions]
  );

  const totals = useMemo(() => calculateSessionsTotals(filtered), [filtered]);
  const comparison = useMemo(() => getWeekComparison(sessions), [sessions]);

  return (
    <div className="space-y-6 pb-24 lg:pb-12">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h1 className="font-display text-3xl font-bold text-[var(--text)]">Histórico</h1>
          <p className="mt-1 text-sm text-[var(--text-muted)]">
            <span className="font-mono-tabular font-medium text-[var(--text)]">{totals.count}</span>{' '}
            {totals.count === 1 ? 'treino' : 'treinos'}
            <span aria-hidden="true"> · </span>
            <span className="font-mono-tabular font-medium text-[var(--text)]">
              {formatDurationLabel(totals.activeMs)}
            </span>{' '}
            pulando
            <span aria-hidden="true"> · </span>
            <span className="font-mono-tabular font-medium text-[var(--text)]">
              {totals.jumps.toLocaleString('pt-BR')}
            </span>{' '}
            pulos
          </p>
        </div>

        <div
          className="inline-flex p-1 rounded-xl bg-[var(--surface-subtle)] border border-[var(--border)] self-start"
          role="tablist"
          aria-label="Filtrar treinos por modo"
        >
          {FILTER_OPTIONS.map((item) => (
            <button
              key={item.id}
              type="button"
              role="tab"
              aria-selected={filter === item.id}
              onClick={() => setHistoryFilter(item.id)}
              className={`min-h-[40px] px-4 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap cursor-pointer ${
                filter === item.id
                  ? 'bg-[var(--surface)] text-[var(--text)] shadow-sm'
                  : 'text-[var(--text-muted)] hover:text-[var(--text)]'
              }`}
            >
              {item.label}
            </button>
          ))}
        </div>
      </div>

      {sessions.length > 0 ? <WeekComparisonCard comparison={comparison} /> : null}

      <SessionHistoryList
        filtered={filtered}
        totalSessionsCount={sessions.length}
        activeFilter={filter}
        onSelectSession={(s) => openSessionSummary(s, { isNew: false, origin: 'history' })}
        onStartWorkout={startNewWorkout}
      />
    </div>
  );
};
