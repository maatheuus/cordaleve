import { createJumpSet, JumpSet } from '../../workout/entities/WorkoutSession';
import {
  CalibrationData,
  DetectionMode,
  EngineDiagnostics,
  JumpState,
  MotionStatus,
  RejectedReason,
  SignalPoint,
} from '../types';
import { DriftGuard } from './DriftGuard';
import {
  computeAdaptiveThreshold,
  evaluatePeriodicTriple,
  isValidJumpInterval,
  MAX_PERIOD_MS,
  MIN_PERIOD_MS,
  PeakRecord,
} from './PeriodicityClassifier';
import { median, SignalFilter } from './SignalFilter';

const SHORT_PAUSE_MS = 1200;
const SET_END_MS = 2500;
const MAX_DIAG_SAMPLES = 64;

export interface JumpEngineConfig {
  mode: DetectionMode;
  sensitivity: number;
  calibration?: CalibrationData;
}

export interface JumpEngineCallbacks {
  onStateChange?: (next: JumpState, prev: JumpState) => void;
  onJump?: (totalJumps: number, cadence: number) => void;
  onSetComplete?: (set: JumpSet) => void;
}

export interface EngineSnapshot {
  state: JumpState;
  manualHold: boolean;
  activeMs: number;
  currentSetMs: number;
  currentSetJumps: number;
  estimatedJumps: number;
  currentCadence: number;
  avgCadence: number;
  longestSetMs: number;
  pausesCount: number;
  sets: JumpSet[];
  lastSignalLevel: number;
  lastPeakAt: number;
  motionStatus: MotionStatus;
  diagnostics: EngineDiagnostics;
}

/**
 * Domain service orchestrating jump signal filtering, drift protection,
 * periodicity validation, and jump/pause/set hysteresis timing.
 */
export class JumpEngine {
  private mode: DetectionMode;
  private sensitivity: number;
  private calibration?: CalibrationData;
  private readonly callbacks: JumpEngineCallbacks;

  private readonly filter = new SignalFilter();
  private readonly driftGuard = new DriftGuard();

  private recentAmplitudes: number[] = [];
  private candidatePeaks: PeakRecord[] = [];
  private pendingSetPeaks: PeakRecord[] = [];
  private jumpIntervalsMs: number[] = [];
  private lastPeakTs = 0;

  private state: JumpState = 'idle';
  private manualHold = false;
  private baseActiveMs = 0;
  private activeSegmentStartTs: number | null = null;
  private currentSetStartWall = 0;
  private currentSetStartPerf = 0;
  private currentSetActiveMs = 0;
  private currentSetJumps = 0;
  private totalJumps = 0;
  private pausesCount = 0;
  private longestSetMs = 0;
  private sets: JumpSet[] = [];
  private currentCadence = 0;
  private lastSignalLevel = 0;
  private motionStatus: MotionStatus = 'still';

  private diagSamples: SignalPoint[] = [];
  private lastMovingRatio = 0;
  private lastAmplitude = 0;
  private rejectedReason: RejectedReason = 'still';
  private readonly wallOffset: number;

  constructor(config: JumpEngineConfig, callbacks: JumpEngineCallbacks = {}) {
    this.mode = config.mode;
    this.sensitivity = config.sensitivity;
    this.calibration = config.calibration;
    this.callbacks = callbacks;
    this.wallOffset = Date.now() - performance.now();
  }

  public updateConfig(config: Partial<JumpEngineConfig>): void {
    if (config.mode) this.mode = config.mode;
    if (typeof config.sensitivity === 'number') this.sensitivity = config.sensitivity;
    if ('calibration' in config) this.calibration = config.calibration;
  }

  public seedFromCheckpoint(data: {
    activeMs: number;
    estimatedJumps: number;
    pausesCount: number;
    longestSetMs: number;
    sets: JumpSet[];
  }): void {
    this.baseActiveMs = data.activeMs;
    this.totalJumps = data.estimatedJumps;
    this.pausesCount = data.pausesCount;
    this.longestSetMs = data.longestSetMs;
    this.sets = [...data.sets];
    this.state = 'idle';
    this.activeSegmentStartTs = null;
    this.currentSetActiveMs = 0;
    this.currentSetJumps = 0;
  }

  public isManualHold(): boolean {
    return this.manualHold;
  }

  public setManualHold(active: boolean, nowPerf: number = performance.now()): void {
    if (active === this.manualHold) return;
    this.manualHold = active;

    if (active) {
      if (this.state === 'jumping' && this.activeSegmentStartTs !== null) {
        const segMs = Math.max(0, nowPerf - this.activeSegmentStartTs);
        this.baseActiveMs += segMs;
        this.currentSetActiveMs += segMs;
        this.activeSegmentStartTs = null;
      }
      this.closeCurrentSet(nowPerf);
      this.pendingSetPeaks = [];
      this.currentCadence = 0;
      this.lastSignalLevel = 0;
      this.state = 'idle';
    } else {
      this.filter.reset();
      this.driftGuard.reset();
      this.pendingSetPeaks = [];
      this.state = 'idle';
    }
  }

  public push(
    nowPerf: number,
    value: number | null,
    meta?: { centroidX?: number; status?: 'ok' | 'still' | 'shake'; movingRatio?: number }
  ): void {
    if (this.manualHold) {
      this.lastSignalLevel *= 0.8;
      return;
    }

    if (typeof meta?.movingRatio === 'number') {
      this.lastMovingRatio = meta.movingRatio;
    }
    if (meta?.status) {
      this.motionStatus = meta.status;
    }

    let isDrifting = false;
    if (this.mode === 'camera' && typeof meta?.centroidX === 'number' && value !== null) {
      isDrifting = this.driftGuard.evaluate(nowPerf, meta.centroidX);
      if (isDrifting) {
        this.motionStatus = 'drift';
        this.rejectedReason = 'drift';
      }
    }

    if (value !== null && !isDrifting) {
      if (!meta?.status) this.motionStatus = 'ok';
      this.rejectedReason = 'none';
      this.processSample(nowPerf, value);
    } else {
      this.lastSignalLevel *= 0.85;
      if (isDrifting) {
        this.rejectedReason = 'drift';
      } else if (meta?.status === 'shake') {
        this.rejectedReason = 'shake';
      } else if (meta?.status === 'still') {
        this.rejectedReason = 'still';
      }
    }

    this.evaluateHysteresis(nowPerf);
  }

  private getThreshold(): number {
    return computeAdaptiveThreshold(
      this.mode,
      this.sensitivity,
      this.recentAmplitudes,
      this.calibration
    );
  }

  private processSample(nowPerf: number, value: number): void {
    const threshold = this.getThreshold();
    const stepResult = this.filter.step(nowPerf, value, this.mode, threshold, this.lastPeakTs);
    if (stepResult.initializedOnly) return;

    this.lastSignalLevel = stepResult.signalLevel;

    if (stepResult.testedAmplitude !== null) {
      this.lastAmplitude = stepResult.testedAmplitude;
      if (stepResult.acceptedPeak) {
        this.registerPeak(nowPerf, stepResult.testedAmplitude);
        this.rejectedReason = 'none';
      } else {
        this.rejectedReason = 'below_threshold';
      }
    }

    this.diagSamples.push({
      ts: nowPerf,
      filtered: stepResult.filtered,
      threshold,
      isPeak: stepResult.acceptedPeak,
    });
    if (this.diagSamples.length > MAX_DIAG_SAMPLES) {
      this.diagSamples.shift();
    }
  }

  private registerPeak(peakTs: number, amplitude: number): void {
    const prevPeakTs = this.lastPeakTs;
    this.lastPeakTs = peakTs;

    this.recentAmplitudes.push(amplitude);
    if (this.recentAmplitudes.length > 16) this.recentAmplitudes.shift();

    this.candidatePeaks.push({ ts: peakTs, amplitude });
    const cutoff = peakTs - 4000;
    while (this.candidatePeaks.length > 0 && this.candidatePeaks[0].ts < cutoff) {
      this.candidatePeaks.shift();
    }

    if (this.state === 'jumping') {
      const prevCandidate = this.candidatePeaks[this.candidatePeaks.length - 2];
      if (prevCandidate) {
        const dt = peakTs - prevCandidate.ts;
        if (isValidJumpInterval(dt)) {
          this.jumpIntervalsMs.push(dt);
          if (this.jumpIntervalsMs.length > 12) this.jumpIntervalsMs.shift();
          this.currentCadence = Math.round(60_000 / median(this.jumpIntervalsMs.slice(-6)));
        }
      }
      this.totalJumps += 1;
      this.currentSetJumps += 1;
      this.callbacks.onJump?.(this.totalJumps, this.currentCadence);
      return;
    }

    this.pendingSetPeaks.push({ ts: peakTs, amplitude });
    while (this.pendingSetPeaks.length > 0 && peakTs - this.pendingSetPeaks[0].ts > 2200) {
      this.pendingSetPeaks.shift();
    }

    if (this.state === 'paused' && peakTs - prevPeakTs <= SET_END_MS) {
      if (this.pendingSetPeaks.length >= 2) {
        const a = this.pendingSetPeaks[this.pendingSetPeaks.length - 2];
        const b = this.pendingSetPeaks[this.pendingSetPeaks.length - 1];
        if (isValidJumpInterval(b.ts - a.ts)) {
          this.transitionToJumping(a.ts, this.pendingSetPeaks.length);
          this.pendingSetPeaks = [];
        }
      }
      return;
    }

    const triple = evaluatePeriodicTriple(this.pendingSetPeaks, this.sensitivity);
    if (triple.isValid && triple.intervals && triple.cadence) {
      this.jumpIntervalsMs.push(triple.intervals[0], triple.intervals[1]);
      if (this.jumpIntervalsMs.length > 12) {
        this.jumpIntervalsMs = this.jumpIntervalsMs.slice(-12);
      }
      this.currentCadence = triple.cadence;
      const firstPeakTs = this.pendingSetPeaks[this.pendingSetPeaks.length - 3].ts;
      this.transitionToJumping(firstPeakTs, 3);
      this.pendingSetPeaks = [];
    }
  }

  private evaluateHysteresis(nowPerf: number): void {
    if (this.state === 'jumping') {
      if (nowPerf - this.lastPeakTs > SHORT_PAUSE_MS) {
        const effectiveEnd = Math.max(
          this.activeSegmentStartTs ?? nowPerf,
          this.lastPeakTs + 150
        );
        const segMs = Math.max(0, effectiveEnd - (this.activeSegmentStartTs ?? effectiveEnd));
        this.baseActiveMs += segMs;
        this.currentSetActiveMs += segMs;
        this.activeSegmentStartTs = null;
        this.pausesCount += 1;
        this.pendingSetPeaks = [];

        const prev = this.state;
        this.state = 'paused';
        this.currentCadence = 0;
        this.callbacks.onStateChange?.('paused', prev);
      }
      return;
    }

    if (this.state === 'paused' && nowPerf - this.lastPeakTs > SET_END_MS) {
      this.closeCurrentSet(this.lastPeakTs + 150);
      const prev = this.state;
      this.state = 'idle';
      this.callbacks.onStateChange?.('idle', prev);
    }
  }

  private transitionToJumping(retroactiveStartTs: number, jumpsToAdd: number): void {
    const prev = this.state;
    this.state = 'jumping';
    this.activeSegmentStartTs = retroactiveStartTs;

    if (prev === 'idle') {
      this.currentSetStartPerf = retroactiveStartTs;
      this.currentSetStartWall = Math.round(this.wallOffset + retroactiveStartTs);
      this.currentSetActiveMs = 0;
      this.currentSetJumps = 0;
    }

    this.totalJumps += jumpsToAdd;
    this.currentSetJumps += jumpsToAdd;
    this.callbacks.onStateChange?.('jumping', prev);
    this.callbacks.onJump?.(this.totalJumps, this.currentCadence);
  }

  private closeCurrentSet(endPerfTs: number): void {
    if (this.currentSetActiveMs >= 800 && this.currentSetJumps >= 2) {
      const durationMs = Math.round(this.currentSetActiveMs);
      if (durationMs > this.longestSetMs) {
        this.longestSetMs = durationMs;
      }
      const set = createJumpSet({
        startedAt:
          this.currentSetStartWall || Math.round(this.wallOffset + this.currentSetStartPerf),
        endedAt: Math.round(this.wallOffset + endPerfTs),
        durationMs,
        jumps: this.currentSetJumps,
      });
      this.sets.push(set);
      this.callbacks.onSetComplete?.(set);
    }
    this.currentSetActiveMs = 0;
    this.currentSetJumps = 0;
  }

  public finalize(nowPerf: number = performance.now()): EngineSnapshot {
    if (this.state === 'jumping' && this.activeSegmentStartTs !== null) {
      const segMs = Math.max(0, nowPerf - this.activeSegmentStartTs);
      this.baseActiveMs += segMs;
      this.currentSetActiveMs += segMs;
      this.activeSegmentStartTs = null;
      this.closeCurrentSet(nowPerf);
      this.state = 'idle';
    } else if (this.state === 'paused') {
      this.closeCurrentSet(this.lastPeakTs || nowPerf);
      this.state = 'idle';
    }
    return this.getSnapshot(nowPerf);
  }

  public getSnapshot(nowPerf: number = performance.now()): EngineSnapshot {
    const runningSeg =
      this.state === 'jumping' && this.activeSegmentStartTs !== null
        ? Math.max(0, nowPerf - this.activeSegmentStartTs)
        : 0;
    const activeMs = Math.round(this.baseActiveMs + runningSeg);
    const currentSetMs = Math.round(this.currentSetActiveMs + runningSeg);
    const avgCadence =
      activeMs >= 3000 && this.totalJumps > 0
        ? Math.round((this.totalJumps / (activeMs / 1000)) * 60)
        : this.currentCadence;

    return {
      state: this.state,
      manualHold: this.manualHold,
      activeMs,
      currentSetMs,
      currentSetJumps: this.currentSetJumps,
      estimatedJumps: this.totalJumps,
      currentCadence: this.currentCadence,
      avgCadence,
      longestSetMs: Math.max(this.longestSetMs, currentSetMs),
      pausesCount: this.pausesCount,
      sets: [...this.sets],
      lastSignalLevel: this.lastSignalLevel,
      lastPeakAt: this.lastPeakTs,
      motionStatus: this.motionStatus,
      diagnostics: {
        samples: this.diagSamples.slice(),
        currentThreshold: this.getThreshold(),
        lastAmplitude: this.lastAmplitude,
        movingRatio: this.lastMovingRatio,
        centroidXSpan: this.driftGuard.getLastSpan(),
        acceptedPeaks: this.totalJumps,
        rejectedReason: this.rejectedReason,
      },
    };
  }

  public getCalibrationStats(): CalibrationData | null {
    if (this.recentAmplitudes.length < 3) return null;
    const medAmp = median(this.recentAmplitudes);
    const medInterval =
      this.jumpIntervalsMs.length > 0 ? median(this.jumpIntervalsMs) : 450;
    return {
      baseAmplitude: Number(medAmp.toFixed(4)),
      referenceCadence: Math.round(
        60_000 / Math.max(MIN_PERIOD_MS, Math.min(MAX_PERIOD_MS, medInterval))
      ),
      calibratedAt: Date.now(),
    };
  }
}
