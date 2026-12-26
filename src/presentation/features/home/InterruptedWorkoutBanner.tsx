import React from 'react';
import { RotateCcw, Trash2 } from 'lucide-react';
import { useNavigationStore } from '../../../application/stores/useNavigationStore';
import { useSettingsStore } from '../../../application/stores/useSettingsStore';
import { useWorkoutHistoryStore } from '../../../application/stores/useWorkoutHistoryStore';
import { formatTimer } from '../../formatters/workoutFormatters';

export const InterruptedWorkoutBanner: React.FC = () => {
  const checkpoint = useWorkoutHistoryStore((s) => s.checkpoint);
  const discardCheckpoint = useWorkoutHistoryStore((s) => s.discardCheckpoint);
  const setMode = useSettingsStore((s) => s.setMode);
  const resumeWorkout = useNavigationStore((s) => s.resumeWorkout);

  if (!checkpoint) return null;

  const handleResume = () => {
    setMode(checkpoint.mode);
    resumeWorkout(checkpoint);
  };

  return (
    <div className="rounded-2xl border border-[var(--paused)]/40 bg-[var(--paused-soft)] p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
      <div className="space-y-1">
        <p className="font-display text-base font-semibold text-[var(--text)]">
          Treino interrompido encontrado
        </p>
        <p className="text-sm text-[var(--text-muted)]">
          <span className="font-mono-tabular font-medium text-[var(--text)]">
            {formatTimer(checkpoint.activeMs)}
          </span>{' '}
          ativos
          <span aria-hidden="true"> · </span>
          {checkpoint.mode === 'camera' ? 'Câmera leve' : 'No bolso'}
          <span aria-hidden="true"> · </span>
          {checkpoint.estimatedJumps} pulos
        </p>
      </div>
      <div className="flex items-center gap-2 shrink-0">
        <button
          type="button"
          onClick={handleResume}
          className="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-xl bg-[var(--accent)] px-4 text-sm font-semibold text-[var(--accent-ink)] hover:bg-[var(--accent-hover)] whitespace-nowrap cursor-pointer"
        >
          <RotateCcw className="h-4 w-4" />
          <span>Retomar</span>
        </button>
        <button
          type="button"
          onClick={discardCheckpoint}
          className="inline-flex min-h-[44px] min-w-[44px] items-center justify-center rounded-xl border border-[var(--border)] bg-[var(--surface)] text-[var(--text-muted)] hover:text-[var(--danger)] cursor-pointer"
          aria-label="Descartar treino interrompido"
        >
          <Trash2 className="h-4 w-4" />
        </button>
      </div>
    </div>
  );
};
