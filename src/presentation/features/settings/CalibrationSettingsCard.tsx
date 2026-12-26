import React from 'react';
import { SlidersHorizontal } from 'lucide-react';
import { useNavigationStore } from '../../../application/stores/useNavigationStore';
import { useSettingsStore } from '../../../application/stores/useSettingsStore';
import { DetectionMode } from '../../../domain/detection/types';

const MODES: readonly DetectionMode[] = ['camera', 'pocket'];

export const CalibrationSettingsCard: React.FC = () => {
  const calibration = useSettingsStore((s) => s.settings.calibration);
  const clearCalibration = useSettingsStore((s) => s.clearCalibration);
  const openCalibration = useNavigationStore((s) => s.openCalibration);

  return (
    <section className="rounded-3xl border border-[var(--border)] bg-[var(--surface)] p-6 space-y-4">
      <h2 className="font-display text-lg font-semibold text-[var(--text)]">Calibração</h2>
      <div className="divide-y divide-[var(--border)]">
        {MODES.map((m) => {
          const cal = calibration[m];
          return (
            <div
              key={m}
              className="py-4 first:pt-1 last:pb-1 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
            >
              <div>
                <p className="text-sm font-semibold text-[var(--text)]">
                  {m === 'camera' ? 'Câmera leve' : 'No bolso'}
                </p>
                <p className="text-xs text-[var(--text-muted)] mt-0.5">
                  {cal
                    ? `Calibrado em ${new Date(cal.calibratedAt).toLocaleDateString('pt-BR')} · ${cal.referenceCadence} pul/min`
                    : 'Usando limites padrão'}
                </p>
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => openCalibration(m)}
                  className="inline-flex min-h-[42px] items-center gap-1.5 rounded-xl border border-[var(--border)] px-3.5 text-xs font-semibold text-[var(--text)] hover:bg-[var(--surface-subtle)] whitespace-nowrap cursor-pointer"
                >
                  <SlidersHorizontal className="h-3.5 w-3.5" />
                  <span>{cal ? 'Recalibrar' : 'Calibrar 5 s'}</span>
                </button>
                {cal ? (
                  <button
                    type="button"
                    onClick={() => clearCalibration(m)}
                    className="min-h-[42px] px-3 rounded-xl text-xs font-medium text-[var(--text-muted)] hover:text-[var(--danger)] cursor-pointer"
                  >
                    Resetar
                  </button>
                ) : null}
              </div>
            </div>
          );
        })}
      </div>
    </section>
  );
};
