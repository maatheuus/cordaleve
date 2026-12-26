import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Check, Copy, Flame, ImageDown, Trophy } from 'lucide-react';
import {
  resolveActiveSummarySession,
  useNavigationStore,
} from '../../../application/stores/useNavigationStore';
import { useSettingsStore } from '../../../application/stores/useSettingsStore';
import { useWorkoutHistoryStore } from '../../../application/stores/useWorkoutHistoryStore';
import { estimateSessionCalories } from '../../../domain/workout/services/CalorieEstimator';
import { evaluateSessionPersonalRecords } from '../../../domain/workout/services/PersonalRecordsService';
import {
  formatDurationLabel,
  formatPlanSummary,
  formatSessionDay,
  formatTimeOfDay,
  formatTimer,
} from '../../formatters/workoutFormatters';
import { SessionSetsList } from './SessionSetsList';
import { WorkoutScreenshotDialog } from './WorkoutScreenshotDialog';

export const SummaryView: React.FC = () => {
  const route = useNavigationStore((s) => s.route);
  const lastVisitedSummarySession = useNavigationStore((s) => s.lastVisitedSummarySession);
  const syncActiveSummary = useNavigationStore((s) => s.syncActiveSummary);
  const closeSummary = useNavigationStore((s) => s.closeSummary);
  const updateSummaryCaptureParams = useNavigationStore((s) => s.updateSummaryCaptureParams);
  const setTab = useNavigationStore((s) => s.setTab);

  const sessions = useWorkoutHistoryStore((s) => s.sessions);
  const isHydrated = useWorkoutHistoryStore((s) => s.isHydrated);
  const updateSessionNote = useWorkoutHistoryStore((s) => s.updateSessionNote);
  const deleteSession = useWorkoutHistoryStore((s) => s.deleteSession);

  const weightKg = useSettingsStore((s) => s.settings.weightKg);
  const appTheme = useSettingsStore((s) => s.settings.theme);

  const session = useMemo(
    () => resolveActiveSummarySession(route, sessions, lastVisitedSummarySession),
    [lastVisitedSummarySession, route, sessions]
  );

  const isNewSession = route.kind === 'summary' ? route.isNew : false;
  const showCaptureDialog = route.kind === 'summary' ? route.captureOpen : false;
  const captureRatio = route.kind === 'summary' ? route.captureRatio : '4:5';
  const captureTheme =
    route.kind === 'summary' && route.captureTheme ? route.captureTheme : appTheme;

  const [note, setNote] = useState(session?.note ?? '');
  const [noteSavedHint, setNoteSavedHint] = useState(false);
  const [copied, setCopied] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const loadedIdRef = useRef<string | null>(session?.id ?? null);

  // Sync local note field whenever navigating to a different session ID or hydrating on reload
  useEffect(() => {
    if (session && session.id !== loadedIdRef.current) {
      loadedIdRef.current = session.id;
      setNote(session.note ?? '');
      setConfirmDelete(false);
    }
  }, [session]);

  // Debounced auto-save so navigating away via Breadcrumbs / Header / Browser Back never loses notes
  useEffect(() => {
    if (!session) return;
    if (note.trim() === (session.note ?? '')) return;

    const timerId = window.setTimeout(() => {
      void updateSessionNote(session.id, note).then((updated) => {
        if (updated) {
          syncActiveSummary(updated);
          setNoteSavedHint(true);
          window.setTimeout(() => setNoteSavedHint(false), 1800);
        }
      });
    }, 450);

    return () => window.clearTimeout(timerId);
  }, [note, session, syncActiveSummary, updateSessionNote]);

  const prBadges = useMemo(
    () => (session ? evaluateSessionPersonalRecords(session, sessions) : []),
    [session, sessions]
  );

  const estimatedKcal = useMemo(
    () => (session ? estimateSessionCalories(session, weightKg) : null),
    [session, weightKg]
  );

  if (!session && !isHydrated) {
    return (
      <div className="mx-auto w-full max-w-xl py-16 text-center text-sm text-[var(--text-muted)]">
        Carregando detalhes do treino...
      </div>
    );
  }

  if (!session) {
    return (
      <div className="mx-auto w-full max-w-xl pb-24 lg:pb-12">
        <div className="rounded-3xl border border-[var(--border)] bg-[var(--surface)] px-6 py-14 text-center space-y-4">
          <h1 className="font-display text-2xl font-bold text-[var(--text)]">
            Treino não encontrado
          </h1>
          <p className="text-sm text-[var(--text-muted)] max-w-sm mx-auto">
            Este treino pode ter sido removido deste aparelho.
          </p>
          <div className="flex flex-wrap items-center justify-center gap-3 pt-2">
            <button
              type="button"
              onClick={() => setTab('history')}
              className="min-h-[46px] rounded-xl bg-[var(--accent)] px-5 text-sm font-bold text-[var(--accent-ink)] hover:bg-[var(--accent-hover)] cursor-pointer"
            >
              Ir para Histórico
            </button>
            <button
              type="button"
              onClick={() => setTab('home')}
              className="min-h-[46px] rounded-xl border border-[var(--border)] px-5 text-sm font-medium text-[var(--text)] hover:bg-[var(--surface-subtle)] cursor-pointer"
            >
              Ir para Início
            </button>
          </div>
        </div>
      </div>
    );
  }

  const handleCopy = async () => {
    const lines = [
      `CordaLeve — ${formatSessionDay(session.startedAt)} (${formatPlanSummary(session.plan)})`,
      `Tempo pulando: ${formatTimer(session.activeMs)}`,
      `Pulos estimados: ${session.estimatedJumps}`,
      `Séries: ${session.sets.length}`,
      `Cadência média: ${session.avgCadence || 0} pul/min`,
      `Maior série: ${formatDurationLabel(session.longestSetMs)}`,
    ];
    if (estimatedKcal !== null) lines.push(`Gasto estimado: ~${estimatedKcal} kcal`);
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
    <div className="mx-auto w-full max-w-xl pb-24 lg:pb-12 space-y-6">
      <header className="flex items-start justify-between gap-4">
        <div className="space-y-2 min-w-0">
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
        </div>

        <button
          type="button"
          onClick={() => updateSummaryCaptureParams({ captureOpen: true })}
          className="inline-flex min-h-[42px] shrink-0 items-center gap-2 rounded-xl border border-[var(--border)] bg-[var(--surface)] px-3.5 text-xs font-semibold text-[var(--text)] hover:bg-[var(--surface-subtle)] transition-colors cursor-pointer"
          aria-label="Exportar captura de tela do treino"
        >
          <ImageDown className="h-4 w-4 text-[var(--accent)]" />
          <span className="hidden sm:inline">Capturar</span>
        </button>
      </header>

      {prBadges.length > 0 ? (
        <div className="flex flex-wrap gap-2" aria-label="Recordes pessoais batidos">
          {prBadges.map((badge) => (
            <span
              key={badge.type}
              className="inline-flex items-center gap-1.5 rounded-full border border-[var(--active)]/50 bg-[var(--active-soft)] px-3 py-1 text-xs font-semibold text-[var(--active)]"
            >
              <Trophy className="h-3.5 w-3.5 shrink-0" />
              <span>{badge.label}</span>
            </span>
          ))}
        </div>
      ) : null}

      <div className="rounded-3xl border border-[var(--border)] bg-[var(--surface)] p-6 sm:p-8 space-y-6">
        <div>
          <p className="text-sm text-[var(--text-muted)]">Tempo ativo pulando</p>
          <p className="mt-1 font-mono-tabular text-6xl font-bold tracking-tight text-[var(--accent)] leading-none">
            {formatTimer(session.activeMs)}
          </p>
          <p className="mt-3 flex flex-wrap items-center gap-x-2 gap-y-1 text-sm text-[var(--text-muted)]">
            <span>Sessão total de {formatDurationLabel(session.elapsedMs)}</span>
            <span aria-hidden="true">·</span>
            <span>
              {session.pausesCount} {session.pausesCount === 1 ? 'pausa' : 'pausas'}
            </span>
            {estimatedKcal !== null ? (
              <>
                <span aria-hidden="true">·</span>
                <span className="inline-flex items-center gap-1 font-mono-tabular font-medium text-[var(--text)]">
                  <Flame className="h-3.5 w-3.5 text-[var(--accent)]" />~{estimatedKcal} kcal
                </span>
              </>
            ) : null}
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
        <div className="flex items-center justify-between gap-2">
          <label htmlFor="session-note" className="block text-sm font-semibold text-[var(--text)]">
            Nota do treino (opcional)
          </label>
          {noteSavedHint ? (
            <span className="text-xs font-medium text-[var(--active)]">Salva automaticamente</span>
          ) : null}
        </div>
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
          {isNewSession ? 'Voltar ao início' : 'Voltar'}
        </button>

        <button
          type="button"
          onClick={() => updateSummaryCaptureParams({ captureOpen: true })}
          className="inline-flex min-h-[48px] w-full items-center justify-center gap-2 rounded-xl border border-[var(--border)] bg-[var(--surface)] text-sm font-semibold text-[var(--text)] hover:bg-[var(--surface-subtle)] cursor-pointer"
        >
          <ImageDown className="h-4 w-4 text-[var(--accent)]" />
          <span>Exportar captura (PNG / Stories)</span>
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
                <span>Copiar texto</span>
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

      <WorkoutScreenshotDialog
        open={showCaptureDialog}
        session={session}
        draftNote={note}
        aspectRatio={captureRatio}
        cardTheme={captureTheme}
        estimatedKcal={estimatedKcal}
        hasPersonalRecord={prBadges.length > 0}
        onAspectRatioChange={(ratio) => updateSummaryCaptureParams({ captureRatio: ratio })}
        onCardThemeChange={(theme) => updateSummaryCaptureParams({ captureTheme: theme })}
        onClose={() => updateSummaryCaptureParams({ captureOpen: false })}
      />
    </div>
  );
};
