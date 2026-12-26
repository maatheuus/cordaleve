import React from 'react';
import {
  ArrowRight,
  Camera,
  Hand,
  RefreshCw,
  SlidersHorizontal,
  Smartphone,
} from 'lucide-react';
import { useNavigationStore } from '../../../application/stores/useNavigationStore';
import { useSettingsStore } from '../../../application/stores/useSettingsStore';
import { formatPlanSummary } from '../../formatters/workoutFormatters';
import { WorkoutPlanPicker } from './WorkoutPlanPicker';

export const DetectionSetupCard: React.FC = () => {
  const mode = useSettingsStore((s) => s.settings.mode);
  const cameraFacing = useSettingsStore((s) => s.settings.cameraFacing);
  const handGesturesEnabled = useSettingsStore((s) => s.settings.handGesturesEnabled);
  const pocketCountdownSec = useSettingsStore((s) => s.settings.pocketCountdownSec);
  const plan = useSettingsStore((s) => s.settings.plan);
  const activeCal = useSettingsStore((s) => s.settings.calibration[s.settings.mode]);

  const setMode = useSettingsStore((s) => s.setMode);
  const toggleCameraFacing = useSettingsStore((s) => s.toggleCameraFacing);
  const toggleHandGestures = useSettingsStore((s) => s.toggleHandGestures);
  const setPlan = useSettingsStore((s) => s.setPlan);

  const openCalibration = useNavigationStore((s) => s.openCalibration);
  const startNewWorkout = useNavigationStore((s) => s.startNewWorkout);

  return (
    <div className="rounded-3xl border border-[var(--border)] bg-[var(--surface)] p-5 sm:p-6 space-y-5">
      <div className="flex items-center justify-between gap-4">
        <h2 className="font-display text-lg font-semibold text-[var(--text)]">Como detectar</h2>
        <button
          type="button"
          onClick={() => openCalibration(mode)}
          className="inline-flex min-h-[42px] items-center gap-1.5 rounded-xl px-3 text-sm font-medium text-[var(--text-muted)] hover:bg-[var(--surface-subtle)] hover:text-[var(--text)] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
        >
          <SlidersHorizontal className="h-4 w-4" />
          <span>{activeCal ? 'Recalibrar' : 'Calibrar (5 s)'}</span>
        </button>
      </div>

      <div className="grid grid-cols-2 gap-2.5" role="radiogroup" aria-label="Modo de detecção">
        <button
          type="button"
          role="radio"
          aria-checked={mode === 'camera'}
          onClick={() => setMode('camera')}
          className={`min-h-[54px] flex items-center justify-center gap-2.5 rounded-2xl border px-4 py-3 text-sm font-semibold transition-colors whitespace-nowrap cursor-pointer ${
            mode === 'camera'
              ? 'border-[var(--accent)] bg-[var(--surface-subtle)] text-[var(--text)]'
              : 'border-[var(--border)] bg-transparent text-[var(--text-muted)] hover:text-[var(--text)] hover:border-[var(--text-muted)]/40'
          }`}
        >
          <Camera className={`h-4 w-4 shrink-0 ${mode === 'camera' ? 'text-[var(--accent)]' : ''}`} />
          <span>Câmera leve</span>
        </button>

        <button
          type="button"
          role="radio"
          aria-checked={mode === 'pocket'}
          onClick={() => setMode('pocket')}
          className={`min-h-[54px] flex items-center justify-center gap-2.5 rounded-2xl border px-4 py-3 text-sm font-semibold transition-colors whitespace-nowrap cursor-pointer ${
            mode === 'pocket'
              ? 'border-[var(--accent)] bg-[var(--surface-subtle)] text-[var(--text)]'
              : 'border-[var(--border)] bg-transparent text-[var(--text-muted)] hover:text-[var(--text)] hover:border-[var(--text-muted)]/40'
          }`}
        >
          <Smartphone
            className={`h-4 w-4 shrink-0 ${mode === 'pocket' ? 'text-[var(--accent)]' : ''}`}
          />
          <span>No bolso</span>
        </button>
      </div>

      {mode === 'camera' ? (
        <div className="space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-3 text-sm text-[var(--text-muted)]">
            <p className="flex-1 min-w-[200px] leading-relaxed">
              Apoie o celular a 2 ou 3 metros. Análise local em 64×48 px, sem gravar vídeo.
              {activeCal ? (
                <span className="text-[var(--active)] font-medium">
                  {' '}
                  Calibrado ({activeCal.referenceCadence} pul/min).
                </span>
              ) : null}
            </p>
            <button
              type="button"
              onClick={toggleCameraFacing}
              className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl border border-[var(--border)] px-3 text-xs font-semibold text-[var(--text)] hover:bg-[var(--surface-subtle)] whitespace-nowrap shrink-0 cursor-pointer"
            >
              <RefreshCw className="h-3.5 w-3.5" />
              <span>{cameraFacing === 'user' ? 'Frontal' : 'Traseira'}</span>
            </button>
          </div>

          <div className="flex items-center justify-between gap-3 rounded-2xl border border-[var(--border)] bg-[var(--surface-subtle)]/50 px-3.5 py-2.5">
            <div className="min-w-0">
              <p className="text-xs font-semibold text-[var(--text)]">Gestos de mão (opcional)</p>
              <p className="text-[11px] text-[var(--text-muted)] leading-snug mt-0.5">
                Feche a mão 1,5 s para pausar · abra para retomar (melhor até ~1,8 m).
              </p>
            </div>
            <button
              type="button"
              onClick={toggleHandGestures}
              aria-pressed={handGesturesEnabled}
              className={`min-h-[38px] inline-flex items-center gap-1.5 rounded-xl border px-3 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                handGesturesEnabled
                  ? 'border-[var(--accent)] bg-[var(--surface)] text-[var(--accent)]'
                  : 'border-[var(--border)] bg-[var(--surface)] text-[var(--text-muted)]'
              }`}
            >
              <Hand className="h-3.5 w-3.5" />
              <span>{handGesturesEnabled ? 'Ligado' : 'Off'}</span>
            </button>
          </div>
        </div>
      ) : (
        <p className="text-sm leading-relaxed text-[var(--text-muted)]">
          {pocketCountdownSec > 0
            ? `Contagem de ${pocketCountdownSec} s para guardar o celular no bolso.`
            : 'Começa imediatamente ao tocar em começar.'}{' '}
          Menor consumo de bateria; mantenha a tela ligada.
          {activeCal ? (
            <span className="text-[var(--active)] font-medium">
              {' '}
              Calibrado ({activeCal.referenceCadence} pul/min).
            </span>
          ) : null}
        </p>
      )}

      <div className="pt-4 border-t border-[var(--border)] space-y-3">
        <div className="flex items-center justify-between gap-3">
          <h2 className="font-display text-base font-semibold text-[var(--text)]">
            Estrutura do treino
          </h2>
          <span className="text-xs font-medium text-[var(--text-muted)]">
            {formatPlanSummary(plan)}
          </span>
        </div>
        <WorkoutPlanPicker plan={plan} onChange={setPlan} />
      </div>

      <button
        type="button"
        onClick={startNewWorkout}
        className="hidden sm:flex min-h-[56px] w-full items-center justify-center gap-2.5 rounded-2xl bg-[var(--accent)] px-6 text-base font-bold text-[var(--accent-ink)] hover:bg-[var(--accent-hover)] active:scale-[0.99] transition-all cursor-pointer"
      >
        <span>Começar treino</span>
        <ArrowRight className="h-5 w-5" />
      </button>
    </div>
  );
};
