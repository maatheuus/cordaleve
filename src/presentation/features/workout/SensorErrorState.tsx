import React from 'react';
import { AlertTriangle } from 'lucide-react';
import { DetectionMode } from '../../../domain/detection/types';

interface SensorErrorStateProps {
  mode: DetectionMode;
  errorMessage: string | null;
  onSwitchMode: () => void;
  onAbort: () => void;
}

export const SensorErrorState: React.FC<SensorErrorStateProps> = ({
  mode,
  errorMessage,
  onSwitchMode,
  onAbort,
}) => (
  <div className="max-w-sm space-y-5 px-2">
    <AlertTriangle className="h-10 w-10 text-[var(--paused)] mx-auto" />
    <div className="space-y-2">
      <h1 className="font-display text-2xl font-bold">Sensor indisponível</h1>
      <p className="text-sm text-[var(--text-muted)] leading-relaxed">{errorMessage}</p>
    </div>
    <div className="flex flex-col gap-3">
      <button
        type="button"
        onClick={onSwitchMode}
        className="min-h-[50px] w-full rounded-2xl bg-[var(--accent)] text-sm font-bold text-[var(--accent-ink)] hover:bg-[var(--accent-hover)] cursor-pointer"
      >
        Usar modo {mode === 'camera' ? 'No bolso' : 'Câmera leve'}
      </button>
      <button
        type="button"
        onClick={onAbort}
        className="min-h-[46px] w-full rounded-2xl border border-[var(--border)] text-sm font-medium text-[var(--text-muted)] hover:text-[var(--text)] cursor-pointer"
      >
        Voltar ao início
      </button>
    </div>
  </div>
);
