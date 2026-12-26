import React from 'react';
import { SensorConnectionState } from '../../../application/hooks/useMotionSensorStream';
import { EngineSnapshot } from '../../../domain/detection/services/JumpEngine';
import { HiitStateSnapshot } from '../../../domain/workout/services/HiitStateMachine';
import { WorkoutPlan } from '../../../domain/workout/value-objects/WorkoutPlan';
import { formatTimer } from '../../formatters/workoutFormatters';

const STATE_LABELS = {
  idle: 'Pronto',
  jumping: 'Pulando',
  paused: 'Pausa curta',
} as const;

interface WorkoutClockDisplayProps {
  countdownLeft: number;
  sensorState: SensorConnectionState;
  snap: EngineSnapshot;
  plan: WorkoutPlan;
  hiitState: HiitStateSnapshot;
  hiitWorkRemainingMs: number;
  hiitRoundProgress: number;
  goalReached: boolean;
  goalProgress: number;
}

export const WorkoutClockDisplay: React.FC<WorkoutClockDisplayProps> = ({
  countdownLeft,
  sensorState,
  snap,
  plan,
  hiitState,
  hiitWorkRemainingMs,
  hiitRoundProgress,
  goalReached,
  goalProgress,
}) => {
  const { phase: hiitPhase, round: hiitRound, restRemainingSec } = hiitState;

  const stateColor = snap.manualHold
    ? 'text-[var(--paused)]'
    : hiitPhase === 'rest'
      ? 'text-[var(--paused)]'
      : hiitPhase === 'done' || goalReached
        ? 'text-[var(--active)]'
        : snap.state === 'jumping'
          ? 'text-[var(--active)]'
          : snap.state === 'paused'
            ? 'text-[var(--paused)]'
            : 'text-[var(--text-muted)]';

  const statusHeading =
    countdownLeft > 0
      ? 'Guarde no bolso'
      : sensorState === 'starting'
        ? 'Preparando sensor...'
        : snap.manualHold
          ? 'Pausado pela mão'
          : plan.type === 'hiit' && hiitPhase === 'rest'
            ? `Descanso · Próx. Round ${hiitRound + 1}/${plan.hiitRounds}`
            : plan.type === 'hiit' && hiitPhase === 'done'
              ? 'HIIT concluído!'
              : plan.type === 'hiit'
                ? `Round ${hiitRound}/${plan.hiitRounds} · ${STATE_LABELS[snap.state]}`
                : goalReached
                  ? `Meta atingida · ${STATE_LABELS[snap.state]}`
                  : STATE_LABELS[snap.state];

  const mainDisplayClock =
    countdownLeft > 0
      ? `${countdownLeft}s`
      : plan.type === 'hiit' && hiitPhase === 'rest'
        ? formatTimer(restRemainingSec * 1000)
        : plan.type === 'hiit' && hiitPhase === 'work'
          ? formatTimer(hiitWorkRemainingMs)
          : formatTimer(snap.activeMs);

  const showProgressBar =
    countdownLeft === 0 &&
    (plan.type === 'goal' || (plan.type === 'hiit' && hiitPhase === 'work'));

  return (
    <div className="space-y-2.5">
      <p className={`font-display text-xl sm:text-2xl font-semibold tracking-tight ${stateColor}`}>
        {statusHeading}
      </p>

      <p
        className={`font-mono-tabular text-[4.5rem] sm:text-[6.5rem] font-bold leading-none tracking-tight transition-colors duration-200 ${
          countdownLeft > 0
            ? 'text-[var(--accent)]'
            : hiitPhase === 'rest'
              ? 'text-[var(--paused)]'
              : snap.state === 'jumping' || hiitPhase === 'done'
                ? 'text-[var(--active)]'
                : 'text-[var(--text)]'
        }`}
      >
        {mainDisplayClock}
      </p>

      {showProgressBar ? (
        <div className="mx-auto w-60 space-y-1.5 pt-1">
          <div className="h-2 w-full rounded-full bg-[var(--surface-subtle)] overflow-hidden">
            <div
              className={`h-full origin-left transition-transform duration-150 ${
                goalReached ? 'bg-[var(--active)]' : 'bg-[var(--accent)]'
              }`}
              style={{
                transform: `scaleX(${Math.max(
                  0.02,
                  plan.type === 'goal' ? goalProgress : hiitRoundProgress
                )})`,
              }}
            />
          </div>
          <p className="text-xs text-[var(--text-muted)] font-mono-tabular">
            {plan.type === 'goal'
              ? plan.goalMetric === 'time'
                ? `${formatTimer(snap.activeMs)} / ${plan.goalMinutes}:00`
                : `${snap.estimatedJumps} / ${plan.goalJumps} pulos`
              : `Total ativo: ${formatTimer(snap.activeMs)}`}
          </p>
        </div>
      ) : null}
    </div>
  );
};
