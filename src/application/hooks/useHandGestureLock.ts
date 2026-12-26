import { MutableRefObject, useCallback, useEffect, useRef, useState } from 'react';
import {
  GestureHoldTracker,
  PendingGestureAction,
} from '../../domain/detection/services/HandGestureClassifier';
import { EngineSnapshot, JumpEngine } from '../../domain/detection/services/JumpEngine';
import { playCue } from '../../infrastructure/feedback/audioCueAdapter';
import { triggerHaptic } from '../../infrastructure/feedback/hapticAdapter';
import { speakCue } from '../../infrastructure/feedback/speechAdapter';
import {
  HandGestureHandle,
  startHandGestureLoop,
} from '../../infrastructure/sensors/mediaPipeGestureAdapter';

export type GestureUiStatus = 'off' | 'loading' | 'ready' | 'error';

interface UseHandGestureLockOptions {
  enabled: boolean;
  videoRef: MutableRefObject<HTMLVideoElement | null>;
  engineRef: MutableRefObject<JumpEngine | null>;
  finishedRef: MutableRefObject<boolean>;
  soundEnabled: boolean;
  voiceEnabled: boolean;
  onSnapshotUpdate: (snapshot: EngineSnapshot) => void;
}

export function useHandGestureLock({
  enabled,
  videoRef,
  engineRef,
  finishedRef,
  soundEnabled,
  voiceEnabled,
  onSnapshotUpdate,
}: UseHandGestureLockOptions) {
  const [gestureStatus, setGestureStatus] = useState<GestureUiStatus>('off');
  const [gestureError, setGestureError] = useState<string | null>(null);
  const [gestureHoldProgress, setGestureHoldProgress] = useState(0);
  const [pendingGestureAction, setPendingGestureAction] =
    useState<PendingGestureAction>(null);

  const trackerRef = useRef(new GestureHoldTracker());
  const handHandleRef = useRef<HandGestureHandle | null>(null);
  const soundRef = useRef(soundEnabled);
  const voiceRef = useRef(voiceEnabled);
  const onSnapshotRef = useRef(onSnapshotUpdate);
  soundRef.current = soundEnabled;
  voiceRef.current = voiceEnabled;
  onSnapshotRef.current = onSnapshotUpdate;

  useEffect(() => {
    if (!enabled) {
      handHandleRef.current?.stop();
      handHandleRef.current = null;
      trackerRef.current.reset();
      setGestureHoldProgress(0);
      setPendingGestureAction(null);
      setGestureStatus('off');
      setGestureError(null);
      return;
    }

    const videoEl = videoRef.current;
    if (!videoEl) return;

    let cancelled = false;
    setGestureError(null);

    const start = async () => {
      try {
        const handle = await startHandGestureLoop(videoEl, {
          onStatus: (st, msg) => {
            if (cancelled) return;
            setGestureStatus(st);
            if (st === 'error' && msg) setGestureError(msg);
          },
          onGesture: (gesture, ts) => {
            if (cancelled || !engineRef.current || finishedRef.current) return;
            const engine = engineRef.current;
            const evalResult = trackerRef.current.evaluate(
              gesture,
              ts,
              engine.isManualHold()
            );

            setPendingGestureAction(evalResult.pendingAction);
            setGestureHoldProgress(evalResult.progress);

            if (evalResult.triggeredHoldState !== null) {
              const shouldHold = evalResult.triggeredHoldState;
              engine.setManualHold(shouldHold, ts);
              if (shouldHold) {
                playCue('gestureHold', soundRef.current);
                triggerHaptic([40, 30, 40]);
                speakCue('Pausado pela mão.', voiceRef.current);
              } else {
                playCue('gestureRelease', soundRef.current);
                triggerHaptic([25, 25, 50]);
                speakCue('Retomado.', voiceRef.current);
              }
              onSnapshotRef.current(engine.getSnapshot(ts));
            }
          },
        });
        if (cancelled) {
          handle.stop();
          return;
        }
        handHandleRef.current = handle;
      } catch {
        // Error already reported via onStatus; automatic jump counting continues unaffected
      }
    };

    void start();

    return () => {
      cancelled = true;
      handHandleRef.current?.stop();
      handHandleRef.current = null;
      trackerRef.current.reset();
      setGestureHoldProgress(0);
      setPendingGestureAction(null);
    };
  }, [enabled, engineRef, finishedRef, videoRef]);

  const unlockManually = useCallback(() => {
    const engine = engineRef.current;
    if (!engine) return;
    const now = performance.now();
    engine.setManualHold(false, now);
    trackerRef.current.reset();
    setGestureHoldProgress(0);
    setPendingGestureAction(null);
    playCue('gestureRelease', soundRef.current);
    triggerHaptic(25);
    speakCue('Retomado.', voiceRef.current);
    onSnapshotRef.current(engine.getSnapshot(now));
  }, [engineRef]);

  return {
    gestureStatus,
    gestureError,
    gestureHoldProgress,
    pendingGestureAction,
    unlockManually,
  };
}
