import React from 'react';
import { ChevronRight } from 'lucide-react';
import { useNavigationStore } from '../../../application/stores/useNavigationStore';
import { useWorkoutHistoryStore } from '../../../application/stores/useWorkoutHistoryStore';
import { serializeRouteToUrl } from '../../../domain/navigation/AppRoute';
import { isPlainLeftClick } from '../../components/layout/BreadcrumbBar';
import {
  formatPlanSummary,
  formatSessionDay,
  formatTimer,
} from '../../formatters/workoutFormatters';

export const RecentWorkoutsCard: React.FC = () => {
  const sessions = useWorkoutHistoryStore((s) => s.sessions);
  const setTab = useNavigationStore((s) => s.setTab);
  const openSessionSummary = useNavigationStore((s) => s.openSessionSummary);

  const recent = sessions.slice(0, 4);

  return (
    <div className="flex-1 rounded-3xl border border-[var(--border)] bg-[var(--surface)] p-6 flex flex-col">
      <div className="flex items-center justify-between gap-4">
        <h2 className="font-display text-lg font-semibold text-[var(--text)]">Últimos treinos</h2>
        {sessions.length > 0 ? (
          <a
            href="/historico"
            onClick={(e) => {
              if (!isPlainLeftClick(e)) return;
              e.preventDefault();
              setTab('history');
            }}
            className="inline-flex min-h-[44px] items-center gap-1 text-sm font-medium text-[var(--text-muted)] hover:text-[var(--text)] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <span>Ver todos</span>
            <ChevronRight className="h-4 w-4" />
          </a>
        ) : null}
      </div>

      {recent.length === 0 ? (
        <div className="flex-1 flex flex-col items-center justify-center py-12 text-center space-y-3">
          <p className="font-display text-lg font-semibold text-[var(--text)]">
            Nenhum treino salvo ainda
          </p>
          <p className="max-w-xs text-sm text-[var(--text-muted)] leading-relaxed">
            Escolha entre treino livre, meta ou rounds HIIT e inicie sua primeira sessão.
          </p>
        </div>
      ) : (
        <ul className="mt-4 divide-y divide-[var(--border)] flex-1">
          {recent.map((session) => {
            const summaryHref = serializeRouteToUrl({
              kind: 'summary',
              sessionId: session.id,
              origin: 'home',
              historyFilter: 'all',
              isNew: false,
              captureOpen: false,
              captureRatio: '4:5',
              captureTheme: null,
            });
            return (
              <li key={session.id}>
                <a
                  href={summaryHref}
                  onClick={(e) => {
                    if (!isPlainLeftClick(e)) return;
                    e.preventDefault();
                    openSessionSummary(session, { isNew: false, origin: 'home' });
                  }}
                  className="w-full min-h-[68px] py-3.5 flex items-center justify-between gap-4 text-left hover:opacity-80 transition-opacity cursor-pointer"
                >
                  <div className="min-w-0">
                    <p className="text-base font-medium text-[var(--text)] truncate">
                      {formatSessionDay(session.startedAt)}
                    </p>
                    <p className="text-xs text-[var(--text-muted)] mt-0.5 truncate">
                      {formatPlanSummary(session.plan)}
                      <span aria-hidden="true"> · </span>
                      {session.mode === 'camera' ? 'Câmera' : 'Bolso'}
                      <span aria-hidden="true"> · </span>
                      {session.estimatedJumps} pulos
                    </p>
                  </div>
                  <div className="text-right shrink-0">
                    <p className="font-mono-tabular text-base font-semibold text-[var(--text)]">
                      {formatTimer(session.activeMs)}
                    </p>
                    <p className="text-xs text-[var(--text-muted)]">pulando</p>
                  </div>
                </a>
              </li>
            );
          })}
        </ul>
      )}

      <div className="mt-6 pt-5 border-t border-[var(--border)] grid grid-cols-2 gap-4 text-xs text-[var(--text-muted)]">
        <div>
          <p className="font-semibold text-[var(--text)]">Voz em português</p>
          <p className="mt-0.5 leading-relaxed">
            Anuncia cada minuto, rounds, descanso e meta atingida.
          </p>
        </div>
        <div>
          <p className="font-semibold text-[var(--text)]">Diagnóstico ao vivo</p>
          <p className="mt-0.5 leading-relaxed">
            Toque no ícone de onda durante o treino para inspecionar o sinal.
          </p>
        </div>
      </div>
    </div>
  );
};
