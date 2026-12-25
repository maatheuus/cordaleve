let sharedAudioCtx: AudioContext | null = null;

function getAudioContext(): AudioContext | null {
  if (typeof window === 'undefined') return null;
  if (!sharedAudioCtx) {
    const AudioCtor =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtor) return null;
    sharedAudioCtx = new AudioCtor();
  }
  if (sharedAudioCtx.state === 'suspended') {
    sharedAudioCtx.resume().catch(() => {});
  }
  return sharedAudioCtx;
}

export function unlockAudio() {
  getAudioContext();
}

function playTone(
  freq: number,
  durationSec: number,
  volume = 0.16,
  type: OscillatorType = 'sine',
  delaySec = 0
) {
  const ctx = getAudioContext();
  if (!ctx) return;
  try {
    const start = ctx.currentTime + delaySec;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, start);
    gain.gain.setValueAtTime(0.0001, start);
    gain.gain.exponentialRampToValueAtTime(volume, start + 0.015);
    gain.gain.exponentialRampToValueAtTime(0.0001, start + durationSec);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(start);
    osc.stop(start + durationSec + 0.02);
  } catch {
    // Ignore audio context errors when blocked
  }
}

export type CueType =
  | 'jumping'
  | 'paused'
  | 'setEnded'
  | 'calibrationTick'
  | 'calibrationDone'
  | 'countdownTick'
  | 'countdownGo'
  | 'roundRest'
  | 'goalReached'
  | 'gestureHold'
  | 'gestureRelease'
  | 'stopped';

export function playCue(cue: CueType, enabled: boolean) {
  if (!enabled) return;
  switch (cue) {
    case 'jumping':
      playTone(660, 0.1, 0.16, 'triangle', 0);
      playTone(880, 0.14, 0.14, 'triangle', 0.09);
      break;
    case 'paused':
      playTone(440, 0.14, 0.14, 'sine', 0);
      break;
    case 'gestureHold':
      playTone(392, 0.11, 0.18, 'triangle', 0);
      playTone(311.13, 0.18, 0.16, 'triangle', 0.1);
      break;
    case 'gestureRelease':
      playTone(523.25, 0.1, 0.18, 'triangle', 0);
      playTone(783.99, 0.18, 0.16, 'triangle', 0.09);
      break;
    case 'setEnded':
      playTone(520, 0.11, 0.14, 'sine', 0);
      playTone(360, 0.2, 0.12, 'sine', 0.12);
      break;
    case 'calibrationTick':
      playTone(720, 0.07, 0.1, 'sine', 0);
      break;
    case 'countdownTick':
      playTone(587.33, 0.08, 0.14, 'sine', 0);
      break;
    case 'countdownGo':
      playTone(880, 0.18, 0.18, 'triangle', 0);
      playTone(1174.66, 0.22, 0.16, 'triangle', 0.1);
      break;
    case 'roundRest':
      playTone(523.25, 0.15, 0.16, 'sine', 0);
      playTone(392, 0.22, 0.14, 'sine', 0.14);
      break;
    case 'goalReached':
      playTone(523.25, 0.1, 0.18, 'triangle', 0);
      playTone(659.25, 0.1, 0.18, 'triangle', 0.1);
      playTone(783.99, 0.1, 0.18, 'triangle', 0.2);
      playTone(1046.5, 0.3, 0.18, 'triangle', 0.3);
      break;
    case 'calibrationDone':
      playTone(523.25, 0.1, 0.15, 'triangle', 0);
      playTone(659.25, 0.1, 0.15, 'triangle', 0.09);
      playTone(783.99, 0.22, 0.15, 'triangle', 0.18);
      break;
    case 'stopped':
      playTone(392, 0.14, 0.14, 'triangle', 0);
      playTone(293.66, 0.24, 0.14, 'triangle', 0.11);
      break;
  }
}

export function speakCue(text: string, enabled: boolean) {
  if (!enabled || typeof window === 'undefined' || !('speechSynthesis' in window)) return;
  try {
    window.speechSynthesis.cancel();
    const utterance = new SpeechSynthesisUtterance(text);
    utterance.lang = 'pt-BR';
    utterance.rate = 1.06;
    utterance.volume = 0.95;
    window.speechSynthesis.speak(utterance);
  } catch {
    // Ignore speech synthesis errors on restricted devices
  }
}

export function cancelSpeech() {
  if (typeof window === 'undefined' || !('speechSynthesis' in window)) return;
  try {
    window.speechSynthesis.cancel();
  } catch {
    // ignore
  }
}

export function triggerHaptic(pattern: number | number[] = 25) {
  if (typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function') {
    try {
      navigator.vibrate(pattern);
    } catch {
      // Ignore unsupported devices
    }
  }
}
