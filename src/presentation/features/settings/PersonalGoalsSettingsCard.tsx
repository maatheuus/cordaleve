import React, { useState } from 'react';
import { useSettingsStore } from '../../../application/stores/useSettingsStore';
import {
  PACER_BPM_OPTIONS,
  WEEKLY_GOAL_DAYS_OPTIONS,
  WEIGHT_KG_LIMITS,
} from '../../../domain/settings/AppSettings';

export const PersonalGoalsSettingsCard: React.FC = () => {
  const pacerBpm = useSettingsStore((s) => s.settings.pacerBpm);
  const weeklyGoalDays = useSettingsStore((s) => s.settings.weeklyGoalDays);
  const weightKg = useSettingsStore((s) => s.settings.weightKg);

  const setPacerBpm = useSettingsStore((s) => s.setPacerBpm);
  const setWeeklyGoalDays = useSettingsStore((s) => s.setWeeklyGoalDays);
  const setWeightKg = useSettingsStore((s) => s.setWeightKg);

  const [weightInput, setWeightInput] = useState(weightKg !== null ? String(weightKg) : '');

  const commitWeight = (raw: string) => {
    setWeightInput(raw);
    const trimmed = raw.trim().replace(',', '.');
    if (!trimmed) {
      setWeightKg(null);
      return;
    }
    const parsed = Number.parseFloat(trimmed);
    if (
      Number.isFinite(parsed) &&
      parsed >= WEIGHT_KG_LIMITS.min &&
      parsed <= WEIGHT_KG_LIMITS.max
    ) {
      setWeightKg(parsed);
    }
  };

  return (
    <section className="rounded-3xl border border-[var(--border)] bg-[var(--surface)] p-6 space-y-6">
      <h2 className="font-display text-lg font-semibold text-[var(--text)]">
        Ritmo, metas e calorias
      </h2>

      {/* Cadence metronome pacer */}
      <div className="space-y-2.5">
        <div>
          <p className="text-sm font-semibold text-[var(--text)]">Metrônomo de cadência (Pacer)</p>
          <p className="text-xs text-[var(--text-muted)] mt-0.5">
            Pulso rítmico opcional durante o treino (também ajustável ao vivo no topo da tela).
          </p>
        </div>
        <div className="flex flex-wrap gap-1.5">
          {PACER_BPM_OPTIONS.map((bpm) => (
            <button
              key={bpm}
              type="button"
              onClick={() => setPacerBpm(bpm)}
              className={`min-h-[40px] px-3.5 rounded-xl border text-xs font-mono-tabular font-semibold transition-colors cursor-pointer ${
                pacerBpm === bpm
                  ? 'border-[var(--accent)] bg-[var(--surface-subtle)] text-[var(--text)]'
                  : 'border-[var(--border)] text-[var(--text-muted)] hover:text-[var(--text)]'
              }`}
            >
              {bpm === 0 ? 'Off' : `${bpm} BPM`}
            </button>
          ))}
        </div>
      </div>

      {/* Weekly consistency target */}
      <div className="pt-5 border-t border-[var(--border)] flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <p className="text-sm font-semibold text-[var(--text)]">Meta semanal de dias ativos</p>
          <p className="text-xs text-[var(--text-muted)] mt-0.5">
            Meta flexível nos últimos 7 dias sem penalizar dias de descanso.
          </p>
        </div>
        <div className="inline-flex flex-wrap gap-1.5 shrink-0">
          {WEEKLY_GOAL_DAYS_OPTIONS.map((days) => (
            <button
              key={days}
              type="button"
              onClick={() => setWeeklyGoalDays(days)}
              className={`min-h-[40px] px-3 rounded-xl border text-xs font-mono-tabular font-semibold transition-colors cursor-pointer ${
                weeklyGoalDays === days
                  ? 'border-[var(--accent)] bg-[var(--surface-subtle)] text-[var(--text)]'
                  : 'border-[var(--border)] text-[var(--text-muted)] hover:text-[var(--text)]'
              }`}
            >
              {days}d
            </button>
          ))}
        </div>
      </div>

      {/* Optional local body weight for MET calories */}
      <div className="pt-5 border-t border-[var(--border)] flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="max-w-md">
          <label htmlFor="weight-kg-input" className="text-sm font-semibold text-[var(--text)]">
            Peso corporal para calorias (opcional)
          </label>
          <p className="text-xs text-[var(--text-muted)] mt-0.5 leading-relaxed">
            Usado apenas neste aparelho para estimar kcal pela cadência real (METs). Deixe vazio se preferir não exibir.
          </p>
        </div>
        <div className="flex items-center gap-2 shrink-0">
          <input
            id="weight-kg-input"
            type="number"
            inputMode="decimal"
            min={WEIGHT_KG_LIMITS.min}
            max={WEIGHT_KG_LIMITS.max}
            step="0.5"
            placeholder="Ex.: 72"
            value={weightInput}
            onChange={(e) => commitWeight(e.target.value)}
            className="h-11 w-24 rounded-xl border border-[var(--border)] bg-[var(--surface-subtle)] px-3 text-sm font-mono-tabular text-[var(--text)] placeholder:text-[var(--text-muted)] focus:border-[var(--accent)] focus:outline-none"
          />
          <span className="text-xs font-medium text-[var(--text-muted)]">kg</span>
          {weightKg !== null ? (
            <button
              type="button"
              onClick={() => {
                setWeightInput('');
                setWeightKg(null);
              }}
              className="min-h-[40px] px-2.5 rounded-xl text-xs font-medium text-[var(--text-muted)] hover:text-[var(--danger)] cursor-pointer"
            >
              Limpar
            </button>
          ) : null}
        </div>
      </div>
    </section>
  );
};
