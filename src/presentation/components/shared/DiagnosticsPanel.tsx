import React from 'react';
import {
  DetectionMode,
  EngineDiagnostics,
  RejectedReason,
} from '../../../domain/detection/types';

interface DiagnosticsPanelProps {
  diagnostics: EngineDiagnostics;
  mode: DetectionMode;
}

const REASON_LABELS: Record<RejectedReason, string> = {
  none: 'Sinal limpo',
  still: 'Pouco movimento',
  shake: 'Câmera tremendo (>60% pixels)',
  drift: 'Deriva lateral (caminhada)',
  below_threshold: 'Abaixo do limiar de pico',
};

const SVG_W = 280;
const SVG_H = 76;
const MID_Y = SVG_H * 0.55;

export const DiagnosticsPanel: React.FC<DiagnosticsPanelProps> = ({ diagnostics, mode }) => {
  const { samples, currentThreshold, lastAmplitude, movingRatio, centroidXSpan, rejectedReason } =
    diagnostics;

  let maxSampleAbs = 0;
  for (const s of samples) {
    const abs = Math.abs(s.filtered);
    if (abs > maxSampleAbs) maxSampleAbs = abs;
  }

  const maxAbs = Math.max(
    currentThreshold * 1.6,
    mode === 'camera' ? 0.08 : 0.8,
    maxSampleAbs
  );

  const scaleY = (v: number) => {
    const clamped = Math.max(-maxAbs, Math.min(maxAbs, v));
    return MID_Y - (clamped / maxAbs) * (SVG_H * 0.42);
  };

  const stepX = samples.length > 1 ? SVG_W / (samples.length - 1) : SVG_W;
  const wavePath = samples
    .map(
      (s, idx) =>
        `${idx === 0 ? 'M' : 'L'} ${(idx * stepX).toFixed(1)} ${scaleY(s.filtered).toFixed(1)}`
    )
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
        viewBox={`0 0 ${SVG_W} ${SVG_H}`}
        className="w-full h-[76px] rounded-xl bg-[var(--surface-subtle)] border border-[var(--border)]"
        aria-label="Gráfico do sinal de movimento filtrado e limiar de detecção"
      >
        <line x1="0" y1={MID_Y} x2={SVG_W} y2={MID_Y} stroke="var(--border)" strokeWidth="1" />
        <line
          x1="0"
          y1={threshY}
          x2={SVG_W}
          y2={threshY}
          stroke="var(--accent)"
          strokeWidth="1"
          strokeDasharray="4 4"
        />
        {wavePath ? (
          <path
            d={wavePath}
            fill="none"
            stroke="var(--active)"
            strokeWidth="2"
            strokeLinejoin="round"
            strokeLinecap="round"
          />
        ) : null}
        {samples.map((s, idx) =>
          s.isPeak ? (
            <circle
              key={`${s.ts}-${idx}`}
              cx={Number((idx * stepX).toFixed(1))}
              cy={Number(scaleY(s.filtered).toFixed(1))}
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
              <span className="font-mono-tabular font-semibold text-[var(--text)]">|a| em g</span>
            </div>
          </>
        )}
      </div>
    </div>
  );
};
