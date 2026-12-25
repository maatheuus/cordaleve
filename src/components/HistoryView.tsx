import React, { useMemo, useState } from 'react';
import { ChevronRight, Minus, TrendingDown, TrendingUp } from 'lucide-react';
import {
  formatDurationLabel,
  formatPlanSummary,
  formatSessionDay,
  formatTimeOfDay,
  formatTimer,
  getWeekComparison,
} from '../lib/format';
import { DetectionMode, WorkoutSession } from '../types/workout';

type FilterMode = 'all' | DetectionMode;

interface HistoryViewProps {
  sessions: WorkoutSession[];
  onSelectSession: (session: WorkoutSession) => void;
  onStartWorkout: () => void;
}

const DeltaText: React.FC<{ value: number | null; suffix?: string }> = ({ value, suffix = '%' }) => {
  if (value === null) {
    return <span className="text-xs text-[var(--text-muted)]">Sem base anterior</span>;
  }
  if (value > 0) {
    return (
      <span className="inline-flex items-center gap-1 text-xs font-semibold text-[var(--active)]">
        <TrendingUp className="h-3.5 w-3.5" />
        +{value}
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

export const HistoryView: React.FC<HistoryViewProps> = ({
  sessions,
  onSelectSession,
  onStartWorkout,
}) => {
  const [filter, setFilter] = useState<FilterMode>('all');

  const filtered = useMemo(() => {
    if (filter === 'all') return sessions;
    return sessions.filter((s) => s.mode === filter);
  }, [filter, sessions]);

  const totals = useMemo(() => {
    return filtered.reduce(
      (acc, s) => ({
        activeMs: acc.activeMs + s.activeMs,
        jumps: acc.jumps + s.estimatedJumps,
        count: acc.count + 1,
      }),
      { activeMs: 0, jumps: 0, count: 0 }
    );
  }, [filtered]);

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

        {/* Interactive segmented filter tabs */}
        <div
          className="inline-flex p-1 rounded-xl bg-[var(--surface-subtle)] border border-[var(--border)] self-start"
          role="tablist"
          aria-label="Filtrar treinos por modo"
        >
          {(
            [
              { id: 'all', label: 'Todos' },
              { id: 'camera', label: 'Câmera' },
              { id: 'pocket', label: 'Bolso' },
            ] as const
          ).map((item) => (
            <button
              key={item.id}
              type="button"
              role="tab"
              aria-selected={filter === item.id}
              onClick={() => setFilter(item.id)}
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

      {/* Week-over-week evolution comparison */}
      {sessions.length > 0 && (
        <section className="rounded-3xl border border-[var(--border)] bg-[var(--surface)] p-6 space-y-6">
          <div className="flex flex-col sm:flex-row sm:items-baseline justify-between gap-2">
            <h2 className="font-display text-lg font-semibold text-[var(--text)]">
              Evolução entre semanas
            </h2>
            <p className="text-xs text-[var(--text-muted)]">
              Esta semana comparada à anterior
            </p>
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
      )}

      {filtered.length === 0 ? (
        <div className="rounded-3xl border border-[var(--border)] bg-[var(--surface)] px-6 py-16 text-center space-y-4">
          <p className="font-display text-xl font-semibold text-[var(--text)]">
            {sessions.length === 0
              ? 'Seu histórico começa no primeiro pulo'
              : 'Nenhum treino neste modo ainda'}
          </p>
          <p className="mx-auto max-w-sm text-sm text-[var(--text-muted)] leading-relaxed">
            Todos os dados ficam guardados exclusivamente neste aparelho, sem precisar criar conta.
          </p>
          <button
            type="button"
            onClick={onStartWorkout}
            className="min-h-[48px] rounded-xl bg-[var(--accent)] px-6 text-sm font-bold text-[var(--accent-ink)] hover:bg-[var(--accent-hover)] cursor-pointer"
          >
            Começar treino
          </button>
        </div>
      ) : (
        <div className="rounded-3xl border border-[var(--border)] bg-[var(--surface)] overflow-hidden">
          <ul className="divide-y divide-[var(--border)]">
            {filtered.map((session) => (
              <li key={session.id}>
                <button
                  type="button"
                  onClick={() => onSelectSession(session)}
                  className="w-full min-h-[76px] px-5 sm:px-6 py-4 flex items-center justify-between gap-4 text-left hover:bg-[var(--surface-subtle)]/60 transition-colors cursor-pointer"
                >
                  <div className="min-w-0">
                    <p className="text-base font-semibold text-[var(--text)] truncate">
                      {formatSessionDay(session.startedAt)}
                      <span className="font-normal text-[var(--text-muted)]">
                        {' '}
                        · {formatTimeOfDay(session.startedAt)}
                      </span>
                    </p>
                    <p className="mt-1 text-xs text-[var(--text-muted)] truncate">
                      {formatPlanSummary(session.plan)}
                      <span aria-hidden="true"> · </span>
                      {session.mode === 'camera' ? 'Câmera leve' : 'No bolso'}
                      <span aria-hidden="true"> · </span>
                      {session.estimatedJumps} pulos
                      {session.avgCadence > 0 && (
                        <>
                          <span aria-hidden="true"> · </span>
                          {session.avgCadence} pul/min
                        </>
                      )}
                    </p>
                  </div>
                  <div className="flex items-center gap-3 shrink-0">
                    <div className="text-right">
                      <p className="font-mono-tabular text-lg font-bold text-[var(--text)]">
                        {formatTimer(session.activeMs)}
                      </p>
                      <p className="text-xs text-[var(--text-muted)]">pulando</p>
                    </div>
                    <ChevronRight className="h-4 w-4 text-[var(--text-muted)]" />
                  </div>
                </button>
              </li>
            ))}
          </ul>
        </div>
      )}
    </div>
  );
};
