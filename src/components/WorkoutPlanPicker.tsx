import React from 'react';
import { Minus, Plus } from 'lucide-react';
import { GoalMetric, WorkoutPlan, WorkoutPlanType } from '../types/workout';
import { formatTimer } from '../lib/format';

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
  const setType = (type: WorkoutPlanType) => onChange({ ...plan, type });
  const setGoalMetric = (goalMetric: GoalMetric) => onChange({ ...plan, goalMetric });

  const hiitTotalSec =
    plan.hiitRounds * plan.hiitWorkSec + Math.max(0, plan.hiitRounds - 1) * plan.hiitRestSec;

  return (
    <div className="space-y-4">
      <div
        className="grid grid-cols-3 gap-1.5 p-1 rounded-2xl bg-[var(--surface-subtle)] border border-[var(--border)]"
        role="tablist"
        aria-label="Estrutura do treino"
      >
        {(
          [
            { id: 'free', label: 'Livre' },
            { id: 'goal', label: 'Meta' },
            { id: 'hiit', label: 'Rounds HIIT' },
          ] as const
        ).map((item) => (
          <button
            key={item.id}
            type="button"
            role="tab"
            aria-selected={plan.type === item.id}
            onClick={() => setType(item.id)}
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

      {plan.type === 'goal' && (
        <div className="space-y-3">
          <div className="flex items-center gap-2">
            {(
              [
                { id: 'time', label: 'Tempo ativo' },
                { id: 'jumps', label: 'Pulos' },
              ] as const
            ).map((m) => (
              <button
                key={m.id}
                type="button"
                onClick={() => setGoalMetric(m.id)}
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
              onDec={() => onChange({ ...plan, goalMinutes: Math.max(1, plan.goalMinutes - 1) })}
              onInc={() => onChange({ ...plan, goalMinutes: Math.min(90, plan.goalMinutes + 1) })}
            />
          ) : (
            <Stepper
              label="Meta de pulos"
              valueLabel={`${plan.goalJumps.toLocaleString('pt-BR')}`}
              onDec={() => onChange({ ...plan, goalJumps: Math.max(50, plan.goalJumps - 50) })}
              onInc={() => onChange({ ...plan, goalJumps: Math.min(10000, plan.goalJumps + 50) })}
            />
          )}
        </div>
      )}

      {plan.type === 'hiit' && (
        <div className="space-y-3">
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
            <Stepper
              label="Rounds"
              valueLabel={`${plan.hiitRounds}×`}
              onDec={() => onChange({ ...plan, hiitRounds: Math.max(1, plan.hiitRounds - 1) })}
              onInc={() => onChange({ ...plan, hiitRounds: Math.min(20, plan.hiitRounds + 1) })}
            />
            <Stepper
              label="Pular"
              valueLabel={formatTimer(plan.hiitWorkSec * 1000)}
              onDec={() =>
                onChange({ ...plan, hiitWorkSec: Math.max(15, plan.hiitWorkSec - 15) })
              }
              onInc={() =>
                onChange({ ...plan, hiitWorkSec: Math.min(600, plan.hiitWorkSec + 15) })
              }
            />
            <Stepper
              label="Descanso"
              valueLabel={formatTimer(plan.hiitRestSec * 1000)}
              onDec={() =>
                onChange({ ...plan, hiitRestSec: Math.max(10, plan.hiitRestSec - 5) })
              }
              onInc={() =>
                onChange({ ...plan, hiitRestSec: Math.min(300, plan.hiitRestSec + 5) })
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
      )}
    </div>
  );
};
