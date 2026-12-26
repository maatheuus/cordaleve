import { useEffect, useRef } from 'react';
import { playPacerTick, unlockAudio } from '../../infrastructure/feedback/audioCueAdapter';

interface UseCadencePacerOptions {
  bpm: number;
  active: boolean;
  soundEnabled: boolean;
}

/**
 * Emits a low-fatigue rhythmic Web Audio metronome pulse at `bpm` jumps/minute
 * while the workout is actively ready/working.
 */
export function useCadencePacer({ bpm, active, soundEnabled }: UseCadencePacerOptions): void {
  const beatRef = useRef(0);

  useEffect(() => {
    if (!active || !soundEnabled || bpm <= 0) {
      beatRef.current = 0;
      return;
    }

    unlockAudio();
    const intervalMs = Math.max(250, Math.round(60_000 / bpm));

    const timerId = window.setInterval(() => {
      const isDownbeat = beatRef.current % 4 === 0;
      beatRef.current += 1;
      playPacerTick(isDownbeat, true);
    }, intervalMs);

    return () => {
      window.clearInterval(timerId);
    };
  }, [active, bpm, soundEnabled]);
}
