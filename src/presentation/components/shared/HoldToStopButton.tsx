import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Square } from 'lucide-react';
import { triggerHaptic } from '../../../infrastructure/feedback/hapticAdapter';

interface HoldToStopButtonProps {
  onComplete: () => void;
  durationMs?: number;
  label?: string;
}

const CIRCLE_RADIUS = 34;
const CIRCUMFERENCE = 2 * Math.PI * CIRCLE_RADIUS;

export const HoldToStopButton: React.FC<HoldToStopButtonProps> = ({
  onComplete,
  durationMs = 2000,
  label = 'Segure 2 s para parar',
}) => {
  const [progress, setProgress] = useState(0);
  const [holding, setHolding] = useState(false);
  const startRef = useRef<number | null>(null);
  const rafRef = useRef<number>(0);
  const completedRef = useRef(false);

  const cancel = useCallback(() => {
    if (rafRef.current) cancelAnimationFrame(rafRef.current);
    startRef.current = null;
    completedRef.current = false;
    setHolding(false);
    setProgress(0);
  }, []);

  const tick = useCallback(() => {
    if (startRef.current === null || completedRef.current) return;
    const elapsed = performance.now() - startRef.current;
    const next = Math.min(1, elapsed / durationMs);
    setProgress(next);

    if (next >= 1) {
      completedRef.current = true;
      setHolding(false);
      triggerHaptic([35, 30, 55]);
      onComplete();
      return;
    }
    rafRef.current = requestAnimationFrame(tick);
  }, [durationMs, onComplete]);

  const handlePointerDown = (e: React.PointerEvent<HTMLButtonElement>) => {
    e.preventDefault();
    if (completedRef.current) return;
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

  const strokeDashoffset = CIRCUMFERENCE * (1 - progress);

  return (
    <div className="flex flex-col items-center gap-3 select-none">
      <button
        type="button"
        onPointerDown={handlePointerDown}
        onPointerUp={cancel}
        onPointerCancel={cancel}
        onPointerLeave={cancel}
        onContextMenu={(e) => e.preventDefault()}
        aria-label={label}
        className={`relative flex h-20 w-20 items-center justify-center rounded-full touch-none focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent)] focus-visible:ring-offset-4 focus-visible:ring-offset-[var(--bg)] transition-transform duration-150 ${
          holding ? 'scale-95' : 'scale-100'
        }`}
      >
        <svg className="absolute inset-0 h-full w-full -rotate-90" viewBox="0 0 80 80" aria-hidden="true">
          <circle
            cx="40"
            cy="40"
            r={CIRCLE_RADIUS}
            fill="var(--surface)"
            stroke="var(--border)"
            strokeWidth="4"
          />
          <circle
            cx="40"
            cy="40"
            r={CIRCLE_RADIUS}
            fill="none"
            stroke="var(--accent)"
            strokeWidth="4.5"
            strokeLinecap="round"
            strokeDasharray={CIRCUMFERENCE}
            strokeDashoffset={strokeDashoffset}
          />
        </svg>
        <Square
          className={`relative z-10 h-6 w-6 transition-colors ${
            holding
              ? 'fill-[var(--accent)] text-[var(--accent)]'
              : 'fill-[var(--text)] text-[var(--text)]'
          }`}
        />
      </button>
      <span className="text-xs font-medium text-[var(--text-muted)]">
        {holding ? `Segurando... ${Math.round(progress * 100)}%` : label}
      </span>
    </div>
  );
};
