import React from 'react';
import { DetectionMode, EngineDiagnostics } from '../types/workout';

interface DiagnosticsPanelProps {
  diagnostics: EngineDiagnostics;
  mode: DetectionMode;
}

const REASON_LABELS: Record<EngineDiagnostics['rejectedReason'], string> = {
  none: 'Sinal limpo',
  still: 'Pouco movimento',
  shake: 'Câmera tremendo (>60% pixels)',
  drift: 'Deriva lateral (caminhada)',
  below_threshold: 'Abaixo do limiar de pico',
};

export const DiagnosticsPanel: React.FC<DiagnosticsPanelProps> = ({ diagnostics, mode }) => {
  const { samples, currentThreshold, lastAmplitude, movingRatio, centroidXSpan, rejectedReason } =
    diagnostics;

  const w = 280;
  const h = 76;
  const midY = h * 0.55;

  const maxAbs = Math.max(
    currentThreshold * 1.6,
    mode === 'camera' ? 0.08 : 0.8,
    ...samples.map((s) => Math.abs(s.filtered))
  );

  const scaleY = (v: number) => {
    const clamped = Math.max(-maxAbs, Math.min(maxAbs, v));
    return midY - (clamped / maxAbs) * (h * 0.42);
  };

  const stepX = samples.length > 1 ? w / (samples.length - 1) : w;
  const wavePath = samples
    .map((s, idx) => `${idx === 0 ? 'M' : 'L'} ${(idx * stepX).toFixed(1)} ${scaleY(s.filtered).toFixed(1)}`)
    .join(' ');

  const threshY = scaleY(currentThreshold);

  return (
    <div className="w-full max-w-md rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-3.5 text-left space-y-2.5">
      <div className="flex items-center justify-between gap-2 text-[11px]">
        <span className="font-semibold text-[var(--text)]">Diagnóstico ao vivo</span>
        <span
          className={`font-medium ${
            rejectedReason === 'none' ? 'text-[var(--active)]' : 'text-[var(--paused)]'
          }`}
        >
          {REASON_LABELS[rejectedReason]}
        </span>
      </div>

      <svg
        viewBox={`0 0 ${w} ${h}`}
        className="w-full h-[76px] rounded-xl bg-[var(--surface-subtle)] border border-[var(--border)]"
        aria-label="Gráfico do sinal de movimento filtrado e limiar de detecção"
      >
        {/* Zero baseline */}
        <line x1="0" y1={midY} x2={w} y2={midY} stroke="var(--border)" strokeWidth="1" />
        {/* Adaptive threshold line */}
        <line
          x1="0"
          y1={threshY}
          x2={w}
          y2={threshY}
          stroke="var(--accent)"
          strokeWidth="1"
          strokeDasharray="4 4"
        />
        {/* Filtered waveform */}
        {wavePath && (
          <path
            d={wavePath}
            fill="none"
            stroke="var(--active)"
            strokeWidth="2"
            strokeLinejoin="round"
            strokeLinecap="round"
          />
        )}
        {/* Peak dots */}
        {samples.map((s, idx) =>
          s.isPeak ? (
            <circle
              key={`${s.ts}-${idx}`}
              cx={idx * stepX}
              cy={scaleY(s.filtered)}
              r="3.2"
              fill="var(--accent)"
            />
          ) : null
        )}
      </svg>

      <div className="grid grid-cols-3 gap-2 text-[11px] text-[var(--text-muted)]">
        <div>
          <span className="block">Limiar / Amp.</span>
          <span className="font-mono-tabular font-semibold text-[var(--text)]">
            {currentThreshold.toFixed(mode === 'camera' ? 3 : 2)} /{' '}
            {lastAmplitude.toFixed(mode === 'camera' ? 3 : 2)}
          </span>
        </div>
        {mode === 'camera' ? (
          <>
            <div>
              <span className="block">Pixels mov.</span>
              <span className="font-mono-tabular font-semibold text-[var(--text)]">
                {Math.round(movingRatio * 100)}%
              </span>
            </div>
            <div>
              <span className="block">Deriva X</span>
              <span className="font-mono-tabular font-semibold text-[var(--text)]">
                {Math.round(centroidXSpan * 100)}%
              </span>
            </div>
          </>
        ) : (
          <>
            <div>
              <span className="block">Picos aceitos</span>
              <span className="font-mono-tabular font-semibold text-[var(--text)]">
                {diagnostics.acceptedPeaks}
              </span>
            </div>
            <div>
              <span className="block">Fonte</span>
              <span className="font-mono-tabular font-semibold text-[var(--text)]">
                |a| em g
              </span>
            </div>
          </>
        )}
      </div>
    </div>
  );
};
