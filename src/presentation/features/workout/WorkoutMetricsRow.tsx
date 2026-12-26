import React from 'react';
import { EngineSnapshot } from '../../../domain/detection/services/JumpEngine';

interface WorkoutMetricsRowProps {
  snap: EngineSnapshot;
}

export const WorkoutMetricsRow: React.FC<WorkoutMetricsRowProps> = ({ snap }) => {
  const currentSetNumber = snap.state === 'idle' ? snap.sets.length : snap.sets.length + 1;

  return (
    <div className="grid grid-cols-3 gap-6 sm:gap-10 w-full max-w-md pt-4 border-t border-[var(--border)]">
      <div>
        <p className="font-mono-tabular text-2xl sm:text-3xl font-bold text-[var(--text)]">
          {currentSetNumber}
        </p>
        <p className="text-xs text-[var(--text-muted)] mt-1">
          {currentSetNumber === 1 ? 'Série' : 'Séries'}
        </p>
      </div>
      <div>
        <p className="font-mono-tabular text-2xl sm:text-3xl font-bold text-[var(--text)]">
          {snap.estimatedJumps}
        </p>
        <p className="text-xs text-[var(--text-muted)] mt-1">Pulos</p>
      </div>
      <div>
        <p className="font-mono-tabular text-2xl sm:text-3xl font-bold text-[var(--text)]">
          {snap.currentCadence > 0 ? snap.currentCadence : snap.avgCadence || '—'}
        </p>
        <p className="text-xs text-[var(--text-muted)] mt-1">pul/min</p>
      </div>
    </div>
  );
};
