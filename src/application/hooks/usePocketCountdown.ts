import { useCallback, useEffect, useRef, useState } from 'react';
import { playCue, unlockAudio } from '../../infrastructure/feedback/audioCueAdapter';
import { triggerHaptic } from '../../infrastructure/feedback/hapticAdapter';
import { speakCue } from '../../infrastructure/feedback/speechAdapter';

interface UsePocketCountdownOptions {
  initialSeconds: number;
  soundEnabled: boolean;
  voiceEnabled: boolean;
}

export function usePocketCountdown({
  initialSeconds,
  soundEnabled,
  voiceEnabled,
}: UsePocketCountdownOptions) {
  const [countdownLeft, setCountdownLeft] = useState(initialSeconds);
  const soundRef = useRef(soundEnabled);
  const voiceRef = useRef(voiceEnabled);
  soundRef.current = soundEnabled;
  voiceRef.current = voiceEnabled;

  useEffect(() => {
    if (countdownLeft <= 0) return;
    unlockAudio();

    if (countdownLeft === initialSeconds) {
      speakCue(
        `Guarde o celular no bolso. Começando em ${countdownLeft} segundos.`,
        voiceRef.current
      );
    }

    const timerId = window.setTimeout(() => {
      const next = countdownLeft - 1;
      if (next > 0 && next <= 3) {
        playCue('countdownTick', soundRef.current);
        triggerHaptic(18);
      } else if (next === 0) {
        playCue('countdownGo', soundRef.current);
        triggerHaptic([35, 30, 35]);
        speakCue('Valendo!', voiceRef.current);
      }
      setCountdownLeft(next);
    }, 1000);

    return () => window.clearTimeout(timerId);
  }, [countdownLeft, initialSeconds]);

  const skipCountdown = useCallback(() => {
    setCountdownLeft(0);
  }, []);

  return {
    countdownLeft,
    skipCountdown,
  };
}
