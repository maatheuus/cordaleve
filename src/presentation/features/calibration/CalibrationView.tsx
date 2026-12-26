import React, { useState } from 'react';
import { ArrowLeft, CheckCircle2, Eye, EyeOff, RefreshCw } from 'lucide-react';
import { useCalibrationSession } from '../../../application/hooks/useCalibrationSession';
import { useNavigationStore } from '../../../application/stores/useNavigationStore';
import { useSettingsStore } from '../../../application/stores/useSettingsStore';
import { DiagnosticsPanel } from '../../components/shared/DiagnosticsPanel';
import { useWakeLock } from '../../hooks/useWakeLock';

export const CalibrationView: React.FC = () => {
  const mode = useNavigationStore((s) => s.calibrateMode);
  const setCalibrateMode = useNavigationStore((s) => s.setCalibrateMode);
  const closeCalibration = useNavigationStore((s) => s.closeCalibration);

  const cameraFacing = useSettingsStore((s) => s.settings.cameraFacing);
  const soundEnabled = useSettingsStore((s) => s.settings.soundEnabled);
  const setMode = useSettingsStore((s) => s.setMode);
  const toggleCameraFacing = useSettingsStore((s) => s.toggleCameraFacing);
  const saveCalibration = useSettingsStore((s) => s.saveCalibration);

  const [showPreview, setShowPreview] = useState(true);

  const {
    phase,
    secondsLeft,
    signalLevel,
    peaksDetected,
    diagnostics,
    errorMsg,
    result,
    videoRef,
    canvasRef,
    startCalibration,
    cleanup,
    resetToIntro,
  } = useCalibrationSession({
    mode,
    cameraFacing,
    soundEnabled,
  });

  useWakeLock(phase === 'running');

  const handleCancel = () => {
    cleanup();
    closeCalibration();
  };

  const handleSave = () => {
    if (!result) return;
    saveCalibration(mode, result);
    closeCalibration();
  };

  const handleSwitchMode = () => {
    const nextMode = mode === 'camera' ? 'pocket' : 'camera';
    resetToIntro();
    setCalibrateMode(nextMode);
    setMode(nextMode);
  };

  return (
    <div className="min-h-[100dvh] bg-[var(--bg)] text-[var(--text)] flex flex-col">
      <div className="mx-auto w-full max-w-xl flex-1 flex flex-col px-5 pt-safe pb-8">
        <header className="h-14 flex items-center justify-between gap-4">
          <button
            type="button"
            onClick={handleCancel}
            className="inline-flex min-h-[44px] items-center gap-2 rounded-xl px-2 text-sm font-medium text-[var(--text-muted)] hover:text-[var(--text)] cursor-pointer"
          >
            <ArrowLeft className="h-5 w-5" />
            <span>Voltar</span>
          </button>
          <span className="text-sm font-medium text-[var(--text-muted)]">
            Calibração ·{' '}
            {mode === 'camera' ? (cameraFacing === 'user' ? 'Frontal' : 'Traseira') : 'No bolso'}
          </span>
        </header>

        <main className="flex-1 flex flex-col items-center justify-center text-center py-6 gap-6">
          <canvas ref={canvasRef} className="hidden" aria-hidden="true" />
          <div
            className={
              mode === 'camera' && (phase === 'intro' || (phase === 'running' && showPreview))
                ? 'relative w-44 h-32 rounded-2xl overflow-hidden border border-[var(--border)] bg-black'
                : 'sr-only'
            }
          >
            <video
              ref={videoRef}
              playsInline
              muted
              autoPlay
              className={`w-full h-full object-cover ${
                cameraFacing === 'user' ? '-scale-x-100' : ''
              }`}
            />
            {mode === 'camera' && phase === 'intro' ? (
              <button
                type="button"
                onClick={toggleCameraFacing}
                className="absolute bottom-2 right-2 flex h-8 w-8 items-center justify-center rounded-lg bg-black/75 text-white cursor-pointer"
                aria-label="Trocar câmera frontal ou traseira"
              >
                <RefreshCw className="h-3.5 w-3.5" />
              </button>
            ) : null}
            {phase === 'running' ? (
              <button
                type="button"
                onClick={() => setShowPreview((v) => !v)}
                className="absolute bottom-2 right-2 flex h-8 w-8 items-center justify-center rounded-lg bg-black/70 text-white cursor-pointer"
                aria-label="Ocultar prévia"
              >
                <EyeOff className="h-4 w-4" />
              </button>
            ) : null}
          </div>

          {mode === 'camera' && phase === 'running' && !showPreview ? (
            <button
              type="button"
              onClick={() => setShowPreview(true)}
              className="inline-flex min-h-[40px] items-center gap-2 rounded-xl border border-[var(--border)] px-3 text-xs font-medium text-[var(--text-muted)] cursor-pointer"
            >
              <Eye className="h-4 w-4" />
              <span>Mostrar prévia</span>
            </button>
          ) : null}

          {phase === 'intro' ? (
            <>
              <div className="space-y-2 max-w-sm">
                <h1 className="font-display text-3xl font-bold text-balance">
                  Calibração rápida em 5 segundos
                </h1>
                <p className="text-sm text-[var(--text-muted)] leading-relaxed">
                  {mode === 'camera'
                    ? 'Apoie o celular a 2 ou 3 metros, toque em iniciar e dê pelo menos 5 pulos no seu ritmo normal.'
                    : 'Toque em iniciar, coloque o celular no bolso e dê pelo menos 5 pulos seguidos no seu ritmo normal.'}
                </p>
              </div>
              <button
                type="button"
                onClick={() => void startCalibration()}
                className="min-h-[54px] w-full max-w-xs rounded-2xl bg-[var(--accent)] px-6 text-base font-bold text-[var(--accent-ink)] hover:bg-[var(--accent-hover)] cursor-pointer"
              >
                Iniciar calibração
              </button>
            </>
          ) : null}

          {phase === 'running' ? (
            <>
              <div className="space-y-2">
                <p className="text-sm font-semibold text-[var(--active)]">
                  Pule agora no seu ritmo
                </p>
                <p className="font-mono-tabular text-7xl font-bold tracking-tight text-[var(--text)]">
                  {secondsLeft}s
                </p>
                <p className="text-sm text-[var(--text-muted)]">
                  Pulos detectados:{' '}
                  <span className="font-mono-tabular font-semibold text-[var(--text)]">
                    {peaksDetected}
                  </span>
                </p>
              </div>

              {diagnostics ? (
                <DiagnosticsPanel diagnostics={diagnostics} mode={mode} />
              ) : (
                <div className="w-full max-w-xs space-y-2">
                  <div className="h-3 w-full overflow-hidden rounded-full bg-[var(--surface-subtle)] border border-[var(--border)]">
                    <div
                      className="h-full origin-left bg-[var(--active)] transition-transform duration-75"
                      style={{ transform: `scaleX(${Math.max(0.03, signalLevel)})` }}
                    />
                  </div>
                  <p className="text-xs text-[var(--text-muted)]">Intensidade do movimento</p>
                </div>
              )}
            </>
          ) : null}

          {phase === 'done' && result ? (
            <>
              <CheckCircle2 className="h-12 w-12 text-[var(--active)]" />
              <div className="space-y-2 max-w-sm">
                <h2 className="font-display text-2xl font-bold">Calibração concluída</h2>
                <p className="text-sm text-[var(--text-muted)]">
                  Ajustamos os limites para o seu ritmo de{' '}
                  <strong className="font-mono-tabular text-[var(--text)]">
                    {result.referenceCadence} pul/min
                  </strong>
                  .
                </p>
              </div>
              <div className="w-full max-w-xs flex flex-col gap-3">
                <button
                  type="button"
                  onClick={handleSave}
                  className="min-h-[52px] w-full rounded-2xl bg-[var(--accent)] text-sm font-bold text-[var(--accent-ink)] hover:bg-[var(--accent-hover)] cursor-pointer"
                >
                  Salvar calibração
                </button>
                <button
                  type="button"
                  onClick={() => void startCalibration()}
                  className="min-h-[46px] w-full rounded-2xl border border-[var(--border)] text-sm font-medium text-[var(--text-muted)] hover:text-[var(--text)] cursor-pointer"
                >
                  Refazer teste
                </button>
              </div>
            </>
          ) : null}

          {phase === 'error' ? (
            <>
              <div className="space-y-2 max-w-sm">
                <h2 className="font-display text-2xl font-bold">Não foi possível calibrar</h2>
                <p className="text-sm text-[var(--text-muted)] leading-relaxed">{errorMsg}</p>
              </div>
              <div className="w-full max-w-xs flex flex-col gap-3">
                <button
                  type="button"
                  onClick={() => void startCalibration()}
                  className="inline-flex min-h-[50px] w-full items-center justify-center gap-2 rounded-2xl bg-[var(--accent)] text-sm font-bold text-[var(--accent-ink)] hover:bg-[var(--accent-hover)] cursor-pointer"
                >
                  <RefreshCw className="h-4 w-4" />
                  <span>Tentar novamente</span>
                </button>
                <button
                  type="button"
                  onClick={handleSwitchMode}
                  className="min-h-[46px] w-full rounded-2xl border border-[var(--border)] text-sm font-medium text-[var(--text)] hover:bg-[var(--surface-subtle)] cursor-pointer"
                >
                  Trocar para {mode === 'camera' ? 'No bolso' : 'Câmera leve'}
                </button>
              </div>
            </>
          ) : null}
        </main>
      </div>
    </div>
  );
};
