import React, { useCallback, useEffect, useRef, useState } from 'react';
import { LockOpen } from 'lucide-react';
import { triggerHaptic } from '../../../infrastructure/feedback/hapticAdapter';
import { formatTimer } from '../../formatters/workoutFormatters';

interface PocketTouchLockOverlayProps {
  activeMs: number;
  estimatedJumps: number;
  onUnlock: () => void;
}

const UNLOCK_HOLD_MS = 1500;
const RING_RADIUS = 30;
const RING_CIRCUMFERENCE = 2 * Math.PI * RING_RADIUS;

/**
 * Pure #000000 OLED full-screen curtain that blocks accidental touches in the pocket
 * while keeping the page visible so WakeLock and DeviceMotion stay active.
 */
export const PocketTouchLockOverlay: React.FC<PocketTouchLockOverlayProps> = ({
  activeMs,
  estimatedJumps,
  onUnlock,
}) => {
  const [progress, setProgress] = useState(0);
  const [holding, setHolding] = useState(false);
  const startRef = useRef<number | null>(null);
  const rafRef = useRef<number>(0);

  const cancelHold = useCallback(() => {
    if (rafRef.current) cancelAnimationFrame(rafRef.current);
    startRef.current = null;
    setHolding(false);
    setProgress(0);
  }, []);

  const tick = useCallback(() => {
    if (startRef.current === null) return;
    const elapsed = performance.now() - startRef.current;
    const pct = Math.min(1, elapsed / UNLOCK_HOLD_MS);
    setProgress(pct);

    if (pct >= 1) {
      startRef.current = null;
      setHolding(false);
      triggerHaptic([25, 25, 45]);
      onUnlock();
      return;
    }
    rafRef.current = requestAnimationFrame(tick);
  }, [onUnlock]);

  const handlePointerDown = (e: React.PointerEvent<HTMLButtonElement>) => {
    e.preventDefault();
    try {
      e.currentTarget.setPointerCapture(e.pointerId);
    } catch {
      // Ignore if pointer capture is unsupported
    }
    startRef.current = performance.now();
    setHolding(true);
    triggerHaptic(12);
    rafRef.current = requestAnimationFrame(tick);
  };

  useEffect(() => {
    return () => {
      if (rafRef.current) cancelAnimationFrame(rafRef.current);
    };
  }, []);

  const dashOffset = RING_CIRCUMFERENCE * (1 - progress);

  return (
    <div
      className="fixed inset-0 z-[60] bg-black text-[#6b7280] flex flex-col items-center justify-between px-6 py-12 select-none touch-none"
      onContextMenu={(e) => e.preventDefault()}
    >
      <p className="text-xs font-medium tracking-wide uppercase text-[#4b5563]">
        Trava de bolso OLED ativa
      </p>

      <div className="text-center space-y-2">
        <p className="font-mono-tabular text-5xl font-bold text-[#6b7280]">
          {formatTimer(activeMs)}
        </p>
        <p className="font-mono-tabular text-sm text-[#4b5563]">
          {estimatedJumps} pulos
        </p>
      </div>

      <div className="flex flex-col items-center gap-2.5">
        <button
          type="button"
          onPointerDown={handlePointerDown}
          onPointerUp={cancelHold}
          onPointerCancel={cancelHold}
          onPointerLeave={cancelHold}
          aria-label="Segure 1,5 segundo para destravar a tela"
          className="relative flex h-18 w-18 items-center justify-center rounded-full cursor-pointer"
        >
          <svg
            className="absolute inset-0 h-full w-full -rotate-90"
            viewBox="0 0 72 72"
            aria-hidden="true"
          >
            <circle
              cx="36"
              cy="36"
              r={RING_RADIUS}
              fill="none"
              stroke="#1f2937"
              strokeWidth="3"
            />
            <circle
              cx="36"
              cy="36"
              r={RING_RADIUS}
              fill="none"
              stroke="#ff5a2a"
              strokeWidth="3.5"
              strokeLinecap="round"
              strokeDasharray={RING_CIRCUMFERENCE}
              strokeDashoffset={dashOffset}
            />
          </svg>
          <LockOpen
            className={`h-5 w-5 transition-colors ${
              holding ? 'text-[#ff5a2a]' : 'text-[#6b7280]'
            }`}
          />
        </button>
        <span className="text-xs text-[#4b5563]">
          {holding
            ? `Destravando... ${Math.round(progress * 100)}%`
            : 'Segure 1,5 s para destravar'}
        </span>
      </div>
    </div>
  );
};
