import { DetectionMode } from '../types';

export const REFRACTORY_MS = 180;

export function median(values: readonly number[]): number {
  if (values.length === 0) return 0;
  const sorted = [...values].sort((a, b) => a - b);
  const mid = Math.floor(sorted.length / 2);
  return sorted.length % 2 === 0
    ? (sorted[mid - 1] + sorted[mid]) * 0.5
    : sorted[mid];
}

export interface SignalStepResult {
  initializedOnly: boolean;
  filtered: number;
  signalLevel: number;
  testedAmplitude: number | null;
  acceptedPeak: boolean;
}

/**
 * Dual-EMA bandpass filter (~0.8 Hz high-pass, ~5.0 Hz low-pass)
 * paired with valley decay tracking and refractory local-maximum peak detection.
 */
export class SignalFilter {
  private fastEma: number | null = null;
  private slowEma: number | null = null;
  private lastSampleTs: number | null = null;
  private prevFiltered = 0;
  private prevPrevFiltered = 0;
  private recentValley = 0;

  public reset(): void {
    this.fastEma = null;
    this.slowEma = null;
    this.lastSampleTs = null;
    this.prevFiltered = 0;
    this.prevPrevFiltered = 0;
    this.recentValley = 0;
  }

  public step(
    nowPerf: number,
    value: number,
    mode: DetectionMode,
    threshold: number,
    lastPeakTs: number
  ): SignalStepResult {
    if (this.fastEma === null || this.slowEma === null || this.lastSampleTs === null) {
      this.fastEma = value;
      this.slowEma = value;
      this.lastSampleTs = nowPerf;
      this.prevFiltered = 0;
      this.prevPrevFiltered = 0;
      this.recentValley = 0;
      return {
        initializedOnly: true,
        filtered: 0,
        signalLevel: 0,
        testedAmplitude: null,
        acceptedPeak: false,
      };
    }

    const dt = Math.min(0.25, Math.max(0.008, (nowPerf - this.lastSampleTs) / 1000));
    this.lastSampleTs = nowPerf;

    const alphaFast = 1 - Math.exp(-dt / 0.035);
    const alphaSlow = 1 - Math.exp(-dt / 0.24);
    this.fastEma += alphaFast * (value - this.fastEma);
    this.slowEma += alphaSlow * (value - this.slowEma);
    const filtered = this.fastEma - this.slowEma;

    const refScale = mode === 'camera' ? 0.14 : 1.3;
    const signalLevel = Math.min(1, Math.abs(filtered) / refScale);

    if (filtered < this.recentValley) {
      this.recentValley = filtered;
    } else {
      this.recentValley *= 0.96;
    }

    const isLocalMax =
      this.prevFiltered > this.prevPrevFiltered && this.prevFiltered >= filtered;

    let testedAmplitude: number | null = null;
    let acceptedPeak = false;

    if (isLocalMax && nowPerf - lastPeakTs >= REFRACTORY_MS) {
      testedAmplitude = this.prevFiltered - this.recentValley;
      if (testedAmplitude >= threshold) {
        this.recentValley = filtered;
        acceptedPeak = true;
      }
    }

    this.prevPrevFiltered = this.prevFiltered;
    this.prevFiltered = filtered;

    return {
      initializedOnly: false,
      filtered,
      signalLevel,
      testedAmplitude,
      acceptedPeak,
    };
  }
}
