import React from 'react';
import { ChevronRight } from 'lucide-react';
import {
  HistoryFilterMode,
  serializeRouteToUrl,
} from '../../../domain/navigation/AppRoute';
import { WorkoutSession } from '../../../domain/workout/entities/WorkoutSession';
import { isPlainLeftClick } from '../../components/layout/BreadcrumbBar';
import {
  formatPlanSummary,
  formatSessionDay,
  formatTimeOfDay,
  formatTimer,
} from '../../formatters/workoutFormatters';

interface SessionHistoryListProps {
  filtered: readonly WorkoutSession[];
  totalSessionsCount: number;
  activeFilter: HistoryFilterMode;
  onSelectSession: (session: WorkoutSession) => void;
  onStartWorkout: () => void;
}

export const SessionHistoryList: React.FC<SessionHistoryListProps> = ({
  filtered,
  totalSessionsCount,
  activeFilter,
  onSelectSession,
  onStartWorkout,
}) => {
  if (filtered.length === 0) {
    return (
      <div className="rounded-3xl border border-[var(--border)] bg-[var(--surface)] px-6 py-16 text-center space-y-4">
        <p className="font-display text-xl font-semibold text-[var(--text)]">
          {totalSessionsCount === 0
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
    );
  }

  return (
    <div className="rounded-3xl border border-[var(--border)] bg-[var(--surface)] overflow-hidden">
      <ul className="divide-y divide-[var(--border)]">
        {filtered.map((session) => {
          const href = serializeRouteToUrl({
            kind: 'summary',
            sessionId: session.id,
            origin: 'history',
            historyFilter: activeFilter,
            isNew: false,
            captureOpen: false,
            captureRatio: '4:5',
            captureTheme: null,
          });
          return (
            <li key={session.id}>
              <a
                href={href}
                onClick={(e) => {
                  if (!isPlainLeftClick(e)) return;
                  e.preventDefault();
                  onSelectSession(session);
                }}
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
                    {session.avgCadence > 0 ? (
                      <>
                        <span aria-hidden="true"> · </span>
                        {session.avgCadence} pul/min
                      </>
                    ) : null}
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
              </a>
            </li>
          );
        })}
      </ul>
    </div>
  );
};
