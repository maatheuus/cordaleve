import {
  CalibrationData,
  DetectionMode,
  EngineSnapshot,
  JumpEngineCallbacks,
  JumpSet,
  JumpState,
  SignalPoint,
} from '../types/workout';

const REFRACTORY_MS = 180;
const MIN_PERIOD_MS = 250; // ~240 jumps/min (4 Hz)
const MAX_PERIOD_MS = 750; // ~80 jumps/min (1.33 Hz)
const SHORT_PAUSE_MS = 1200;
const SET_END_MS = 2500;
const MAX_CV = 0.28; // periodicity variance limit
const MAX_DRIFT_SPAN = 0.18; // horizontal centroid shift guard for camera mode

export interface JumpEngineConfig {
  mode: DetectionMode;
  sensitivity: number; // 0.5..1.8 (higher = easier to trigger)
  calibration?: CalibrationData;
}

interface PeakRecord {
  ts: number;
  amplitude: number;
}

function median(values: number[]): number {
  if (values.length === 0) return 0;
  const sorted = [...values].sort((a, b) => a - b);
  const mid = Math.floor(sorted.length / 2);
  return sorted.length % 2 === 0 ? (sorted[mid - 1] + sorted[mid]) * 0.5 : sorted[mid];
}

export class JumpEngine {
  private mode: DetectionMode;
  private sensitivity: number;
  private calibration?: CalibrationData;
  private callbacks: JumpEngineCallbacks;

  // Dual-EMA bandpass filter state (~0.8 Hz low-cut, ~5.0 Hz high-cut)
  private fastEma: number | null = null;
  private slowEma: number | null = null;
  private lastSampleTs: number | null = null;

  // Peak detection state
  private prevFiltered = 0;
  private prevPrevFiltered = 0;
  private recentValley = 0;
  private recentAmplitudes: number[] = [];
  private candidatePeaks: PeakRecord[] = [];
  private lastPeakTs = 0;

  // Camera horizontal drift tracker
  private centroidXWindow: { ts: number; x: number }[] = [];

  // Hysteresis & session clock state (performance.now() timestamps)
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
  private jumpIntervalsMs: number[] = [];
  private currentCadence = 0;
  private lastSignalLevel = 0;
  private motionStatus: 'ok' | 'still' | 'shake' | 'drift' = 'still';

  // Live diagnostics buffer (lightweight ring of ~64 samples)
  private diagSamples: SignalPoint[] = [];
  private lastMovingRatio = 0;
  private lastCentroidXSpan = 0;
  private lastAmplitude = 0;
  private rejectedReason: 'none' | 'still' | 'shake' | 'drift' | 'below_threshold' = 'still';

  // Pending peaks before confirming periodic jumping
  private pendingSetPeaks: PeakRecord[] = [];

  // Track last wall clock offset for accurate JumpSet timestamps
  private wallOffset: number;

  constructor(config: JumpEngineConfig, callbacks: JumpEngineCallbacks = {}) {
    this.mode = config.mode;
    this.sensitivity = config.sensitivity;
    this.calibration = config.calibration;
    this.callbacks = callbacks;
    this.wallOffset = Date.now() - performance.now();
  }

  public updateConfig(config: Partial<JumpEngineConfig>) {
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
  }) {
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

  private getBaseThreshold(): number {
    // Camera vertical centroid is normalized 0..1; pocket magnitude is normalized in g around ~1.0
    const defaultMin = this.mode === 'camera' ? 0.035 : 0.34;
    const calibrated = this.calibration?.baseAmplitude
      ? Math.max(this.mode === 'camera' ? 0.02 : 0.2, this.calibration.baseAmplitude * 0.42)
      : defaultMin;
    // Higher sensitivity lowers the threshold
    const sensScale = 1 / Math.max(0.5, Math.min(1.8, this.sensitivity));
    return calibrated * sensScale;
  }

  private getAdaptiveThreshold(): number {
    const floor = this.getBaseThreshold();
    if (this.recentAmplitudes.length < 3) return floor;
    const med = median(this.recentAmplitudes.slice(-10));
    const adaptive = med * 0.4;
    return Math.max(floor, adaptive * (1 / Math.max(0.7, Math.min(1.6, this.sensitivity))));
  }

  public isManualHold(): boolean {
    return this.manualHold;
  }

  public setManualHold(active: boolean, nowPerf: number = performance.now()) {
    if (active === this.manualHold) return;
    this.manualHold = active;

    if (active) {
      // Freeze active segment cleanly without incrementing automatic stumble pauses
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
      // Reset filter/peak history so resuming starts cleanly without stale peaks
      this.fastEma = null;
      this.slowEma = null;
      this.lastSampleTs = null;
      this.prevFiltered = 0;
      this.prevPrevFiltered = 0;
      this.recentValley = 0;
      this.pendingSetPeaks = [];
      this.centroidXWindow = [];
      this.state = 'idle';
    }
  }

  public push(
    nowPerf: number,
    value: number | null,
    meta?: { centroidX?: number; status?: 'ok' | 'still' | 'shake'; movingRatio?: number }
  ) {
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

    // Drift guard for camera mode: reject sustained horizontal walking across frame
    let isDrifting = false;
    if (this.mode === 'camera' && typeof meta?.centroidX === 'number' && value !== null) {
      this.centroidXWindow.push({ ts: nowPerf, x: meta.centroidX });
      const cutoff = nowPerf - 1800;
      while (this.centroidXWindow.length > 0 && this.centroidXWindow[0].ts < cutoff) {
        this.centroidXWindow.shift();
      }
      if (this.centroidXWindow.length >= 4) {
        let minX = 1;
        let maxX = 0;
        for (const p of this.centroidXWindow) {
          if (p.x < minX) minX = p.x;
          if (p.x > maxX) maxX = p.x;
        }
        this.lastCentroidXSpan = maxX - minX;
        if (this.lastCentroidXSpan > MAX_DRIFT_SPAN) {
          isDrifting = true;
          this.motionStatus = 'drift';
          this.rejectedReason = 'drift';
        }
      }
    }

    // Always evaluate timeout hysteresis even when value is null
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

  private processSample(nowPerf: number, value: number) {
    if (this.fastEma === null || this.slowEma === null || this.lastSampleTs === null) {
      this.fastEma = value;
      this.slowEma = value;
      this.lastSampleTs = nowPerf;
      this.prevFiltered = 0;
      this.prevPrevFiltered = 0;
      this.recentValley = 0;
      return;
    }

    const dt = Math.min(0.25, Math.max(0.008, (nowPerf - this.lastSampleTs) / 1000));
    this.lastSampleTs = nowPerf;

    // Bandpass via difference of two time-constant-normalized EMAs
    // Low-pass ~5.0 Hz (tau ~ 0.032s), high-pass ~0.8 Hz (tau ~ 0.20s)
    const alphaFast = 1 - Math.exp(-dt / 0.035);
    const alphaSlow = 1 - Math.exp(-dt / 0.24);
    this.fastEma += alphaFast * (value - this.fastEma);
    this.slowEma += alphaSlow * (value - this.slowEma);
    const filtered = this.fastEma - this.slowEma;

    // Normalize visual signal strength 0..1
    const refScale = this.mode === 'camera' ? 0.14 : 1.3;
    this.lastSignalLevel = Math.min(1, Math.abs(filtered) / refScale);

    // Track valley between peaks
    if (filtered < this.recentValley) {
      this.recentValley = filtered;
    } else {
      this.recentValley *= 0.96;
    }

    // Local maximum detection on prevFiltered
    const isLocalMax =
      this.prevFiltered > this.prevPrevFiltered && this.prevFiltered >= filtered;
    const threshold = this.getAdaptiveThreshold();
    let acceptedPeak = false;

    if (isLocalMax && nowPerf - this.lastPeakTs >= REFRACTORY_MS) {
      const amplitude = this.prevFiltered - this.recentValley;
      this.lastAmplitude = amplitude;

      if (amplitude >= threshold) {
        this.registerPeak(nowPerf, amplitude);
        this.recentValley = filtered;
        acceptedPeak = true;
        this.rejectedReason = 'none';
      } else {
        this.rejectedReason = 'below_threshold';
      }
    }

    // Record compact sample for live diagnostics view
    this.diagSamples.push({
      ts: nowPerf,
      filtered,
      threshold,
      isPeak: acceptedPeak,
    });
    if (this.diagSamples.length > 64) {
      this.diagSamples.shift();
    }

    this.prevPrevFiltered = this.prevFiltered;
    this.prevFiltered = filtered;
  }

  private registerPeak(peakTs: number, amplitude: number) {
    const prevPeakTs = this.lastPeakTs;
    this.lastPeakTs = peakTs;
    this.recentAmplitudes.push(amplitude);
    if (this.recentAmplitudes.length > 16) this.recentAmplitudes.shift();

    this.candidatePeaks.push({ ts: peakTs, amplitude });
    // Keep last ~4 seconds of peaks
    const cutoff = peakTs - 4000;
    while (this.candidatePeaks.length > 0 && this.candidatePeaks[0].ts < cutoff) {
      this.candidatePeaks.shift();
    }

    if (this.state === 'jumping') {
      const last = this.candidatePeaks[this.candidatePeaks.length - 2];
      if (last) {
        const dt = peakTs - last.ts;
        if (dt >= MIN_PERIOD_MS && dt <= MAX_PERIOD_MS) {
          this.jumpIntervalsMs.push(dt);
          if (this.jumpIntervalsMs.length > 12) this.jumpIntervalsMs.shift();
          this.currentCadence = Math.round(60000 / median(this.jumpIntervalsMs.slice(-6)));
        }
      }
      this.totalJumps += 1;
      this.currentSetJumps += 1;
      this.callbacks.onJump?.(this.totalJumps, this.currentCadence);
      return;
    }

    // In 'idle' or 'paused': check periodicity across recent peaks
    this.pendingSetPeaks.push({ ts: peakTs, amplitude });
    while (
      this.pendingSetPeaks.length > 0 &&
      peakTs - this.pendingSetPeaks[0].ts > 2200
    ) {
      this.pendingSetPeaks.shift();
    }

    if (this.state === 'paused' && peakTs - prevPeakTs <= SET_END_MS) {
      // Resume same set quickly once a valid follow-up peak confirms rhythm
      if (this.pendingSetPeaks.length >= 2) {
        const a = this.pendingSetPeaks[this.pendingSetPeaks.length - 2];
        const b = this.pendingSetPeaks[this.pendingSetPeaks.length - 1];
        const interval = b.ts - a.ts;
        if (interval >= MIN_PERIOD_MS && interval <= MAX_PERIOD_MS) {
          this.transitionTo('jumping', a.ts, this.pendingSetPeaks.length);
          this.pendingSetPeaks = [];
          return;
        }
      }
      return;
    }

    if (this.isPeriodicTriple(this.pendingSetPeaks)) {
      const firstPeakTs = this.pendingSetPeaks[this.pendingSetPeaks.length - 3].ts;
      const jumpsToAdd = 3;
      this.transitionTo('jumping', firstPeakTs, jumpsToAdd);
      this.pendingSetPeaks = [];
    }
  }

  private isPeriodicTriple(peaks: PeakRecord[]): boolean {
    if (peaks.length < 3) return false;
    const p1 = peaks[peaks.length - 3];
    const p2 = peaks[peaks.length - 2];
    const p3 = peaks[peaks.length - 1];
    const d1 = p2.ts - p1.ts;
    const d2 = p3.ts - p2.ts;
    if (d1 < MIN_PERIOD_MS || d1 > MAX_PERIOD_MS) return false;
    if (d2 < MIN_PERIOD_MS || d2 > MAX_PERIOD_MS) return false;

    const mean = (d1 + d2) * 0.5;
    const variance = ((d1 - mean) ** 2 + (d2 - mean) ** 2) * 0.5;
    const cv = Math.sqrt(variance) / mean;
    const allowedCv = MAX_CV + (this.sensitivity - 1) * 0.05;
    if (cv <= Math.max(0.2, Math.min(0.36, allowedCv))) {
      this.jumpIntervalsMs.push(d1, d2);
      if (this.jumpIntervalsMs.length > 12) {
        this.jumpIntervalsMs = this.jumpIntervalsMs.slice(-12);
      }
      this.currentCadence = Math.round(60000 / mean);
      return true;
    }
    return false;
  }

  private evaluateHysteresis(nowPerf: number) {
    if (this.state === 'jumping') {
      const silenceMs = nowPerf - this.lastPeakTs;
      if (silenceMs > SHORT_PAUSE_MS) {
        // Retroactively subtract the idle tail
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
    } else if (this.state === 'paused') {
      const silenceMs = nowPerf - this.lastPeakTs;
      if (silenceMs > SET_END_MS) {
        this.closeCurrentSet(this.lastPeakTs + 150);
        const prev = this.state;
        this.state = 'idle';
        this.callbacks.onStateChange?.('idle', prev);
      }
    }
  }

  private transitionTo(next: JumpState, retroactiveStartTs: number, jumpsToAdd: number) {
    const prev = this.state;
    if (next === 'jumping') {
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
  }

  private closeCurrentSet(endPerfTs: number) {
    if (this.currentSetActiveMs >= 800 && this.currentSetJumps >= 2) {
      const durationMs = Math.round(this.currentSetActiveMs);
      if (durationMs > this.longestSetMs) {
        this.longestSetMs = durationMs;
      }
      const set: JumpSet = {
        id: `set-${Date.now()}-${this.sets.length + 1}`,
        startedAt: this.currentSetStartWall || Math.round(this.wallOffset + this.currentSetStartPerf),
        endedAt: Math.round(this.wallOffset + endPerfTs),
        durationMs,
        jumps: this.currentSetJumps,
      };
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
        currentThreshold: this.getAdaptiveThreshold(),
        lastAmplitude: this.lastAmplitude,
        movingRatio: this.lastMovingRatio,
        centroidXSpan: this.lastCentroidXSpan,
        acceptedPeaks: this.totalJumps,
        rejectedReason: this.rejectedReason,
      },
    };
  }

  public getCalibrationStats(): CalibrationData | null {
    if (this.recentAmplitudes.length < 3) return null;
    const medAmp = median(this.recentAmplitudes);
    const intervals = this.jumpIntervalsMs.length > 0 ? this.jumpIntervalsMs : [];
    const medInterval = intervals.length > 0 ? median(intervals) : 450;
    return {
      baseAmplitude: Number(medAmp.toFixed(4)),
      referenceCadence: Math.round(60000 / Math.max(MIN_PERIOD_MS, Math.min(MAX_PERIOD_MS, medInterval))),
      calibratedAt: Date.now(),
    };
  }

  public getRecentAmplitudes(): number[] {
    return [...this.recentAmplitudes];
  }
}
