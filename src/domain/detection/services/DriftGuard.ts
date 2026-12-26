const DRIFT_WINDOW_MS = 1800;
const MAX_DRIFT_SPAN = 0.18;
const MIN_SAMPLES_FOR_DRIFT = 4;

interface CentroidSample {
  ts: number;
  x: number;
}

/**
 * Guards camera-based jump detection against false positives caused by
 * horizontal walking or panning across the frame.
 */
export class DriftGuard {
  private window: CentroidSample[] = [];
  private lastSpan = 0;

  public reset(): void {
    this.window = [];
    this.lastSpan = 0;
  }

  public getLastSpan(): number {
    return this.lastSpan;
  }

  public evaluate(nowPerf: number, centroidX: number): boolean {
    this.window.push({ ts: nowPerf, x: centroidX });
    const cutoff = nowPerf - DRIFT_WINDOW_MS;
    while (this.window.length > 0 && this.window[0].ts < cutoff) {
      this.window.shift();
    }

    if (this.window.length < MIN_SAMPLES_FOR_DRIFT) {
      return false;
    }

    let minX = 1;
    let maxX = 0;
    for (const point of this.window) {
      if (point.x < minX) minX = point.x;
      if (point.x > maxX) maxX = point.x;
    }
    this.lastSpan = maxX - minX;
    return this.lastSpan > MAX_DRIFT_SPAN;
  }
}
