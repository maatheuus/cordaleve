import { WorkoutPlan } from '../value-objects/WorkoutPlan';

export type HiitPhase = 'work' | 'rest' | 'done';

export interface HiitStateSnapshot {
  phase: HiitPhase;
  round: number;
  roundStartActiveMs: number;
  restRemainingSec: number;
}

export type HiitTransitionEvent =
  | { type: 'none' }
  | { type: 'round_rest_started'; completedRound: number; restSec: number }
  | { type: 'rest_countdown_tick'; remainingSec: number }
  | { type: 'round_work_started'; round: number }
  | { type: 'hiit_completed' };

export class HiitStateMachine {
  private phase: HiitPhase = 'work';
  private round = 1;
  private roundStartActiveMs = 0;
  private restRemainingSec: number;
  private restEndPerf = 0;

  constructor(initialRestSec: number) {
    this.restRemainingSec = initialRestSec;
  }

  public getPhase(): HiitPhase {
    return this.phase;
  }

  public getSnapshot(): HiitStateSnapshot {
    return {
      phase: this.phase,
      round: this.round,
      roundStartActiveMs: this.roundStartActiveMs,
      restRemainingSec: this.restRemainingSec,
    };
  }

  public step(
    nowPerf: number,
    activeMs: number,
    plan: WorkoutPlan
  ): { snapshot: HiitStateSnapshot; event: HiitTransitionEvent } {
    if (plan.type !== 'hiit' || this.phase === 'done') {
      return { snapshot: this.getSnapshot(), event: { type: 'none' } };
    }

    if (this.phase === 'work') {
      const roundActiveMs = activeMs - this.roundStartActiveMs;
      if (roundActiveMs >= plan.hiitWorkSec * 1000) {
        if (this.round >= plan.hiitRounds) {
          this.phase = 'done';
          return {
            snapshot: this.getSnapshot(),
            event: { type: 'hiit_completed' },
          };
        }

        const completedRound = this.round;
        this.phase = 'rest';
        this.restEndPerf = nowPerf + plan.hiitRestSec * 1000;
        this.restRemainingSec = plan.hiitRestSec;
        return {
          snapshot: this.getSnapshot(),
          event: {
            type: 'round_rest_started',
            completedRound,
            restSec: plan.hiitRestSec,
          },
        };
      }
      return { snapshot: this.getSnapshot(), event: { type: 'none' } };
    }

    // phase === 'rest'
    const remMs = this.restEndPerf - nowPerf;
    const remSec = Math.max(0, Math.ceil(remMs / 1000));
    const prevSec = this.restRemainingSec;
    this.restRemainingSec = remSec;

    if (remMs <= 0) {
      this.round += 1;
      this.phase = 'work';
      this.roundStartActiveMs = activeMs;
      return {
        snapshot: this.getSnapshot(),
        event: { type: 'round_work_started', round: this.round },
      };
    }

    if (prevSec !== remSec && remSec > 0 && remSec <= 3) {
      return {
        snapshot: this.getSnapshot(),
        event: { type: 'rest_countdown_tick', remainingSec: remSec },
      };
    }

    return { snapshot: this.getSnapshot(), event: { type: 'none' } };
  }
}
