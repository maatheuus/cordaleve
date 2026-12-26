import React, { useState } from 'react';
import { Check, Copy } from 'lucide-react';
import { useNavigationStore } from '../../../application/stores/useNavigationStore';
import { useWorkoutHistoryStore } from '../../../application/stores/useWorkoutHistoryStore';
import {
  formatDurationLabel,
  formatPlanSummary,
  formatSessionDay,
  formatTimeOfDay,
  formatTimer,
} from '../../formatters/workoutFormatters';
import { SessionSetsList } from './SessionSetsList';

export const SummaryView: React.FC = () => {
  const activeSummary = useNavigationStore((s) => s.activeSummary);
  const syncActiveSummary = useNavigationStore((s) => s.syncActiveSummary);
  const closeSummary = useNavigationStore((s) => s.closeSummary);

  const updateSessionNote = useWorkoutHistoryStore((s) => s.updateSessionNote);
  const deleteSession = useWorkoutHistoryStore((s) => s.deleteSession);

  const session = activeSummary?.session;
  const isNewSession = activeSummary?.isNew ?? false;

  const [note, setNote] = useState(session?.note ?? '');
  const [copied, setCopied] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);

  if (!session) return null;

  const handleCopy = async () => {
    const lines = [
      `CordaLeve — ${formatSessionDay(session.startedAt)} (${formatPlanSummary(session.plan)})`,
      `Tempo pulando: ${formatTimer(session.activeMs)}`,
      `Pulos estimados: ${session.estimatedJumps}`,
      `Séries: ${session.sets.length}`,
      `Cadência média: ${session.avgCadence || 0} pul/min`,
      `Maior série: ${formatDurationLabel(session.longestSetMs)}`,
    ];
    if (note.trim()) lines.push(`Nota: ${note.trim()}`);
    try {
      await navigator.clipboard.writeText(lines.join('\n'));
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2000);
    } catch {
      // Clipboard API unavailable in non-secure contexts
    }
  };

  const handleDone = async () => {
    if (note.trim() !== (session.note ?? '')) {
      const updated = await updateSessionNote(session.id, note);
      if (updated) syncActiveSummary(updated);
    }
    closeSummary();
  };

  const handleDelete = async () => {
    await deleteSession(session.id);
    closeSummary();
  };

  return (
    <div className="min-h-[100dvh] bg-[var(--bg)] text-[var(--text)] px-5 pt-safe pb-12">
      <div className="mx-auto w-full max-w-xl py-8 space-y-6">
        <header className="space-y-2">
          <p className="text-sm text-[var(--text-muted)]">
            {formatSessionDay(session.startedAt)} · {formatTimeOfDay(session.startedAt)}
            <span aria-hidden="true"> · </span>
            {formatPlanSummary(session.plan)}
            <span aria-hidden="true"> · </span>
            {session.mode === 'camera' ? 'Câmera leve' : 'No bolso'}
          </p>
          <h1 className="font-display text-3xl sm:text-4xl font-bold text-balance">
            {isNewSession ? 'Treino salvo no aparelho' : 'Detalhes do treino'}
          </h1>
          {session.plan && session.plan.type !== 'free' ? (
            <p className="text-sm font-medium text-[var(--active)]">
              {session.completedPlan
                ? 'Objetivo concluído.'
                : 'Encerrado antes de completar o objetivo.'}
            </p>
          ) : null}
        </header>

        <div className="rounded-3xl border border-[var(--border)] bg-[var(--surface)] p-6 sm:p-8 space-y-6">
          <div>
            <p className="text-sm text-[var(--text-muted)]">Tempo ativo pulando</p>
            <p className="mt-1 font-mono-tabular text-6xl font-bold tracking-tight text-[var(--accent)] leading-none">
              {formatTimer(session.activeMs)}
            </p>
            <p className="mt-3 text-sm text-[var(--text-muted)]">
              Sessão total de {formatDurationLabel(session.elapsedMs)}
              <span aria-hidden="true"> · </span>
              {session.pausesCount} {session.pausesCount === 1 ? 'pausa' : 'pausas'}
            </p>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-3 gap-5 pt-6 border-t border-[var(--border)]">
            <div>
              <p className="font-mono-tabular text-2xl font-bold text-[var(--text)]">
                {session.estimatedJumps.toLocaleString('pt-BR')}
              </p>
              <p className="text-xs text-[var(--text-muted)] mt-0.5">Pulos estimados</p>
            </div>
            <div>
              <p className="font-mono-tabular text-2xl font-bold text-[var(--text)]">
                {session.avgCadence || '—'}
              </p>
              <p className="text-xs text-[var(--text-muted)] mt-0.5">Cadência média (pul/min)</p>
            </div>
            <div className="col-span-2 sm:col-span-1">
              <p className="font-mono-tabular text-2xl font-bold text-[var(--text)]">
                {formatDurationLabel(session.longestSetMs)}
              </p>
              <p className="text-xs text-[var(--text-muted)] mt-0.5">Maior série</p>
            </div>
          </div>
        </div>

        <SessionSetsList sets={session.sets} />

        <section className="rounded-3xl border border-[var(--border)] bg-[var(--surface)] p-6 space-y-2.5">
          <label htmlFor="session-note" className="block text-sm font-semibold text-[var(--text)]">
            Nota do treino (opcional)
          </label>
          <textarea
            id="session-note"
            value={note}
            maxLength={500}
            onChange={(e) => setNote(e.target.value)}
            rows={2}
            placeholder="Ex.: piso duro na sala, corda de PVC, ritmo leve..."
            className="w-full resize-none rounded-xl border border-[var(--border)] bg-[var(--surface-subtle)] px-3.5 py-2.5 text-sm text-[var(--text)] placeholder:text-[var(--text-muted)] focus:border-[var(--accent)] focus:outline-none"
          />
        </section>

        <div className="space-y-3">
          <button
            type="button"
            onClick={() => void handleDone()}
            className="min-h-[54px] w-full rounded-2xl bg-[var(--accent)] text-base font-bold text-[var(--accent-ink)] hover:bg-[var(--accent-hover)] cursor-pointer"
          >
            Concluir
          </button>

          <div className="grid grid-cols-2 gap-3">
            <button
              type="button"
              onClick={() => void handleCopy()}
              className="inline-flex min-h-[46px] items-center justify-center gap-2 rounded-xl border border-[var(--border)] bg-[var(--surface)] text-sm font-medium text-[var(--text)] hover:bg-[var(--surface-subtle)] cursor-pointer"
            >
              {copied ? (
                <>
                  <Check className="h-4 w-4 text-[var(--active)]" />
                  <span>Copiado</span>
                </>
              ) : (
                <>
                  <Copy className="h-4 w-4" />
                  <span>Copiar resumo</span>
                </>
              )}
            </button>

            {confirmDelete ? (
              <button
                type="button"
                onClick={() => void handleDelete()}
                className="min-h-[46px] rounded-xl bg-[var(--danger)] text-sm font-semibold text-white hover:opacity-90 cursor-pointer"
              >
                Confirmar exclusão
              </button>
            ) : (
              <button
                type="button"
                onClick={() => setConfirmDelete(true)}
                className="min-h-[46px] rounded-xl border border-[var(--border)] bg-[var(--surface)] text-sm font-medium text-[var(--text-muted)] hover:text-[var(--danger)] cursor-pointer"
              >
                Excluir treino
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
