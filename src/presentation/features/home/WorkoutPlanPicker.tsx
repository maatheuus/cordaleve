import React from 'react';
import { Minus, Plus } from 'lucide-react';
import {
  calculateHiitTotalSeconds,
  GoalMetric,
  isPlanMatchingPreset,
  PLAN_LIMITS,
  WORKOUT_PLAN_PRESETS,
  WorkoutPlan,
  WorkoutPlanType,
} from '../../../domain/workout/value-objects/WorkoutPlan';
import { formatTimer } from '../../formatters/workoutFormatters';

interface WorkoutPlanPickerProps {
  plan: WorkoutPlan;
  onChange: (plan: WorkoutPlan) => void;
}

interface StepperProps {
  label: string;
  valueLabel: string;
  onDec: () => void;
  onInc: () => void;
}

const PLAN_TABS: ReadonlyArray<{ id: WorkoutPlanType; label: string }> = [
  { id: 'free', label: 'Livre' },
  { id: 'goal', label: 'Meta' },
  { id: 'hiit', label: 'Rounds HIIT' },
];

const GOAL_METRICS: ReadonlyArray<{ id: GoalMetric; label: string }> = [
  { id: 'time', label: 'Tempo ativo' },
  { id: 'jumps', label: 'Pulos' },
];

const Stepper: React.FC<StepperProps> = ({ label, valueLabel, onDec, onInc }) => (
  <div className="flex flex-col items-center gap-1.5 rounded-2xl border border-[var(--border)] bg-[var(--surface-subtle)] p-2.5">
    <span className="text-[11px] font-medium text-[var(--text-muted)]">{label}</span>
    <div className="flex w-full items-center justify-between gap-1">
      <button
        type="button"
        onClick={onDec}
        className="flex h-9 w-9 items-center justify-center rounded-xl bg-[var(--surface)] border border-[var(--border)] text-[var(--text)] hover:border-[var(--accent)] cursor-pointer shrink-0"
        aria-label={`Diminuir ${label}`}
      >
        <Minus className="h-3.5 w-3.5" />
      </button>
      <span className="font-mono-tabular text-sm font-bold text-[var(--text)] whitespace-nowrap">
        {valueLabel}
      </span>
      <button
        type="button"
        onClick={onInc}
        className="flex h-9 w-9 items-center justify-center rounded-xl bg-[var(--surface)] border border-[var(--border)] text-[var(--text)] hover:border-[var(--accent)] cursor-pointer shrink-0"
        aria-label={`Aumentar ${label}`}
      >
        <Plus className="h-3.5 w-3.5" />
      </button>
    </div>
  </div>
);

export const WorkoutPlanPicker: React.FC<WorkoutPlanPickerProps> = ({ plan, onChange }) => {
  const hiitTotalSec = calculateHiitTotalSeconds(plan);
  const workStep = plan.hiitWorkSec < 60 ? 5 : 15;

  return (
    <div className="space-y-3.5">
      <div
        className="grid grid-cols-3 gap-1.5 p-1 rounded-2xl bg-[var(--surface-subtle)] border border-[var(--border)]"
        role="tablist"
        aria-label="Estrutura do treino"
      >
        {PLAN_TABS.map((item) => (
          <button
            key={item.id}
            type="button"
            role="tab"
            aria-selected={plan.type === item.id}
            onClick={() => onChange({ ...plan, type: item.id })}
            className={`min-h-[40px] rounded-xl text-xs font-semibold transition-colors whitespace-nowrap cursor-pointer ${
              plan.type === item.id
                ? 'bg-[var(--surface)] text-[var(--text)] shadow-sm'
                : 'text-[var(--text-muted)] hover:text-[var(--text)]'
            }`}
          >
            {item.label}
          </button>
        ))}
      </div>

      {/* 1-tap quick workout templates */}
      <div className="flex flex-wrap gap-1.5" aria-label="Templates rápidos de treino">
        {WORKOUT_PLAN_PRESETS.map((preset) => {
          const active = isPlanMatchingPreset(plan, preset);
          return (
            <button
              key={preset.id}
              type="button"
              onClick={() => onChange({ ...plan, ...preset.apply })}
              className={`min-h-[32px] inline-flex items-center gap-1.5 rounded-xl border px-2.5 py-1 text-[11px] font-medium transition-colors cursor-pointer ${
                active
                  ? 'border-[var(--accent)] bg-[var(--surface-subtle)] text-[var(--text)] font-semibold'
                  : 'border-[var(--border)] bg-transparent text-[var(--text-muted)] hover:text-[var(--text)]'
              }`}
            >
              <span>{preset.label}</span>
              <span className="font-mono-tabular opacity-75">· {preset.subtitle}</span>
            </button>
          );
        })}
      </div>

      {plan.type === 'goal' ? (
        <div className="space-y-3 pt-1">
          <div className="flex items-center gap-2">
            {GOAL_METRICS.map((m) => (
              <button
                key={m.id}
                type="button"
                onClick={() => onChange({ ...plan, goalMetric: m.id })}
                className={`min-h-[38px] flex-1 rounded-xl border text-xs font-semibold transition-colors whitespace-nowrap cursor-pointer ${
                  plan.goalMetric === m.id
                    ? 'border-[var(--accent)] bg-[var(--surface-subtle)] text-[var(--text)]'
                    : 'border-[var(--border)] text-[var(--text-muted)] hover:text-[var(--text)]'
                }`}
              >
                {m.label}
              </button>
            ))}
          </div>

          {plan.goalMetric === 'time' ? (
            <Stepper
              label="Meta de tempo pulando"
              valueLabel={`${plan.goalMinutes} min`}
              onDec={() =>
                onChange({
                  ...plan,
                  goalMinutes: Math.max(PLAN_LIMITS.goalMinutes.min, plan.goalMinutes - 1),
                })
              }
              onInc={() =>
                onChange({
                  ...plan,
                  goalMinutes: Math.min(PLAN_LIMITS.goalMinutes.max, plan.goalMinutes + 1),
                })
              }
            />
          ) : (
            <Stepper
              label="Meta de pulos"
              valueLabel={plan.goalJumps.toLocaleString('pt-BR')}
              onDec={() =>
                onChange({
                  ...plan,
                  goalJumps: Math.max(PLAN_LIMITS.goalJumps.min, plan.goalJumps - 50),
                })
              }
              onInc={() =>
                onChange({
                  ...plan,
                  goalJumps: Math.min(PLAN_LIMITS.goalJumps.max, plan.goalJumps + 50),
                })
              }
            />
          )}
        </div>
      ) : null}

      {plan.type === 'hiit' ? (
        <div className="space-y-3 pt-1">
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
            <Stepper
              label="Rounds"
              valueLabel={`${plan.hiitRounds}×`}
              onDec={() =>
                onChange({
                  ...plan,
                  hiitRounds: Math.max(PLAN_LIMITS.hiitRounds.min, plan.hiitRounds - 1),
                })
              }
              onInc={() =>
                onChange({
                  ...plan,
                  hiitRounds: Math.min(PLAN_LIMITS.hiitRounds.max, plan.hiitRounds + 1),
                })
              }
            />
            <Stepper
              label="Pular"
              valueLabel={formatTimer(plan.hiitWorkSec * 1000)}
              onDec={() =>
                onChange({
                  ...plan,
                  hiitWorkSec: Math.max(PLAN_LIMITS.hiitWorkSec.min, plan.hiitWorkSec - workStep),
                })
              }
              onInc={() =>
                onChange({
                  ...plan,
                  hiitWorkSec: Math.min(PLAN_LIMITS.hiitWorkSec.max, plan.hiitWorkSec + workStep),
                })
              }
            />
            <Stepper
              label="Descanso"
              valueLabel={formatTimer(plan.hiitRestSec * 1000)}
              onDec={() =>
                onChange({
                  ...plan,
                  hiitRestSec: Math.max(PLAN_LIMITS.hiitRestSec.min, plan.hiitRestSec - 5),
                })
              }
              onInc={() =>
                onChange({
                  ...plan,
                  hiitRestSec: Math.min(PLAN_LIMITS.hiitRestSec.max, plan.hiitRestSec + 5),
                })
              }
            />
          </div>
          <p className="text-xs text-[var(--text-muted)]">
            Duração estimada:{' '}
            <span className="font-mono-tabular font-semibold text-[var(--text)]">
              {formatTimer(hiitTotalSec * 1000)}
            </span>{' '}
            ({formatTimer(plan.hiitRounds * plan.hiitWorkSec * 1000)} pulando)
          </p>
        </div>
      ) : null}
    </div>
  );
};
