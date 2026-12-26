import React from 'react';
import { Play } from 'lucide-react';
import { GestureUiStatus } from '../../../application/hooks/useHandGestureLock';
import { PendingGestureAction } from '../../../domain/detection/services/HandGestureClassifier';

interface GestureStatusBannerProps {
  enabled: boolean;
  manualHold: boolean;
  gestureStatus: GestureUiStatus;
  gestureError: string | null;
  gestureHoldProgress: number;
  pendingGestureAction: PendingGestureAction;
  onManualUnlock: () => void;
}

export const GestureStatusBanner: React.FC<GestureStatusBannerProps> = ({
  enabled,
  manualHold,
  gestureStatus,
  gestureError,
  gestureHoldProgress,
  pendingGestureAction,
  onManualUnlock,
}) => {
  if (!enabled) {
    if (!manualHold) return null;
    return (
      <button
        type="button"
        onClick={onManualUnlock}
        className="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-xl bg-[var(--active)] px-5 text-sm font-bold text-black hover:opacity-90 cursor-pointer"
      >
        <Play className="h-4 w-4 fill-current" />
        <span>Destravar e retomar</span>
      </button>
    );
  }

  return (
    <div className="w-full max-w-xs space-y-2">
      {pendingGestureAction ? (
        <>
          <div className="h-2 w-full rounded-full bg-[var(--surface-subtle)] overflow-hidden">
            <div
              className={`h-full origin-left transition-transform duration-100 ${
                pendingGestureAction === 'pause' ? 'bg-[var(--paused)]' : 'bg-[var(--active)]'
              }`}
              style={{ transform: `scaleX(${Math.max(0.05, gestureHoldProgress)})` }}
            />
          </div>
          <p className="text-xs font-semibold text-[var(--text)]">
            {pendingGestureAction === 'pause'
              ? 'Mão fechada — segure para pausar...'
              : 'Mão aberta — segure para retomar...'}
          </p>
        </>
      ) : gestureStatus === 'loading' ? (
        <p className="text-xs text-[var(--text-muted)]">Carregando detector de mãos...</p>
      ) : gestureStatus === 'error' && gestureError ? (
        <p className="text-xs text-[var(--paused)] leading-relaxed">{gestureError}</p>
      ) : manualHold ? (
        <button
          type="button"
          onClick={onManualUnlock}
          className="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-xl bg-[var(--active)] px-5 text-sm font-bold text-black hover:opacity-90 cursor-pointer"
        >
          <Play className="h-4 w-4 fill-current" />
          <span>Destravar e retomar</span>
        </button>
      ) : (
        <p className="text-xs text-[var(--text-muted)]">
          Gestos ativos · Feche a mão 1,5 s para pausar
        </p>
      )}
    </div>
  );
};
