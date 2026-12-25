import React, { useEffect, useRef, useState } from 'react';
import { ArrowLeft, CheckCircle2, Eye, EyeOff, RefreshCw } from 'lucide-react';
import { JumpEngine } from '../engine/JumpEngine';
import {
  MotionHandle,
  requestPocketMotionPermission,
  startCameraSource,
  startPocketSource,
} from '../engine/motionSources';
import { playCue, triggerHaptic, unlockAudio } from '../lib/audio';
import { useWakeLock } from '../hooks/useWakeLock';
import { CalibrationData, CameraFacing, DetectionMode, EngineDiagnostics } from '../types/workout';
import { DiagnosticsPanel } from './DiagnosticsPanel';

interface CalibrationViewProps {
  mode: DetectionMode;
  cameraFacing: CameraFacing;
  soundEnabled: boolean;
  onComplete: (mode: DetectionMode, data: CalibrationData) => void;
  onCancel: () => void;
  onSwitchMode: (mode: DetectionMode) => void;
  onSwitchCameraFacing: (facing: CameraFacing) => void;
}

const TARGET_SECONDS = 5;

export const CalibrationView: React.FC<CalibrationViewProps> = ({
  mode,
  cameraFacing,
  soundEnabled,
  onComplete,
  onCancel,
  onSwitchMode,
  onSwitchCameraFacing,
}) => {
  const [phase, setPhase] = useState<'intro' | 'running' | 'done' | 'error'>('intro');
  const [secondsLeft, setSecondsLeft] = useState(TARGET_SECONDS);
  const [signalLevel, setSignalLevel] = useState(0);
  const [peaksDetected, setPeaksDetected] = useState(0);
  const [showPreview, setShowPreview] = useState(true);
  const [diagnostics, setDiagnostics] = useState<EngineDiagnostics | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [result, setResult] = useState<CalibrationData | null>(null);

  const videoRef = useRef<HTMLVideoElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const handleRef = useRef<MotionHandle | null>(null);
  const engineRef = useRef<JumpEngine | null>(null);
  const intervalRef = useRef<number>(0);

  useWakeLock(phase === 'running');

  const cleanup = () => {
    if (intervalRef.current) window.clearInterval(intervalRef.current);
    handleRef.current?.stop();
    handleRef.current = null;
  };

  useEffect(() => {
    return () => cleanup();
  }, []);

  const startCalibration = async () => {
    unlockAudio();
    setErrorMsg(null);
    setPeaksDetected(0);
    setSecondsLeft(TARGET_SECONDS);

    const engine = new JumpEngine(
      { mode, sensitivity: 1.0 },
      {
        onJump: (total) => {
          setPeaksDetected(total);
          playCue('calibrationTick', soundEnabled);
          triggerHaptic(15);
        },
      }
    );
    engineRef.current = engine;

    try {
      if (mode === 'camera') {
        if (!videoRef.current || !canvasRef.current) return;
        const h = await startCameraSource(
          videoRef.current,
          canvasRef.current,
          (sample) => {
            engine.push(sample.nowPerf, sample.value, {
              centroidX: sample.centroidX,
              movingRatio: sample.movingRatio,
              status: sample.status,
            });
            const snap = engine.getSnapshot(sample.nowPerf);
            setSignalLevel(snap.lastSignalLevel);
            setDiagnostics(snap.diagnostics);
          },
          undefined,
          cameraFacing
        );
        handleRef.current = h;
      } else {
        await requestPocketMotionPermission();
        const h = startPocketSource(
          (sample) => {
            engine.push(sample.nowPerf, sample.value, { status: sample.status });
            const snap = engine.getSnapshot(sample.nowPerf);
            setSignalLevel(snap.lastSignalLevel);
            setDiagnostics(snap.diagnostics);
          },
          () => {
            cleanup();
            setErrorMsg(
              'Nenhum dado do acelerômetro foi recebido. No computador não há sensor de movimento — teste no celular ou use Câmera leve.'
            );
            setPhase('error');
          }
        );
        handleRef.current = h;
      }

      setPhase('running');
      const startTs = performance.now();

      intervalRef.current = window.setInterval(() => {
        const elapsedSec = (performance.now() - startTs) / 1000;
        const remaining = Math.max(0, Math.ceil(TARGET_SECONDS - elapsedSec));
        setSecondsLeft(remaining);

        if (elapsedSec >= TARGET_SECONDS) {
          cleanup();
          const cal = engine.getCalibrationStats();
          if (cal) {
            setResult(cal);
            setPhase('done');
            playCue('calibrationDone', soundEnabled);
            triggerHaptic([30, 40, 50]);
          } else {
            setErrorMsg(
              'Não detectamos pulos regulares suficientes nesses 5 segundos. Tente novamente pulando um pouco mais forte ou mais perto da câmera.'
            );
            setPhase('error');
          }
        }
      }, 150);
    } catch (err) {
      cleanup();
      setErrorMsg(err instanceof Error ? err.message : 'Falha ao acessar o sensor.');
      setPhase('error');
    }
  };

  const handleSave = () => {
    if (result) {
      onComplete(mode, result);
    }
  };

  return (
    <div className="min-h-[100dvh] bg-[var(--bg)] text-[var(--text)] flex flex-col">
      <div className="mx-auto w-full max-w-xl flex-1 flex flex-col px-5 pt-safe pb-8">
        <header className="h-14 flex items-center justify-between gap-4">
          <button
            type="button"
            onClick={() => {
              cleanup();
              onCancel();
            }}
            className="inline-flex min-h-[44px] items-center gap-2 rounded-xl px-2 text-sm font-medium text-[var(--text-muted)] hover:text-[var(--text)] cursor-pointer"
          >
            <ArrowLeft className="h-5 w-5" />
            <span>Voltar</span>
          </button>
          <span className="text-sm font-medium text-[var(--text-muted)]">
            Calibração · {mode === 'camera' ? (cameraFacing === 'user' ? 'Frontal' : 'Traseira') : 'No bolso'}
          </span>
        </header>

        <main className="flex-1 flex flex-col items-center justify-center text-center py-6 gap-6">
          {/* Hidden processing canvas + camera video element */}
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
              className={`w-full h-full object-cover ${cameraFacing === 'user' ? '-scale-x-100' : ''}`}
            />
            {mode === 'camera' && phase === 'intro' && (
              <button
                type="button"
                onClick={() => onSwitchCameraFacing(cameraFacing === 'user' ? 'environment' : 'user')}
                className="absolute bottom-2 right-2 flex h-8 w-8 items-center justify-center rounded-lg bg-black/75 text-white cursor-pointer"
                aria-label="Trocar câmera frontal ou traseira"
              >
                <RefreshCw className="h-3.5 w-3.5" />
              </button>
            )}
            {phase === 'running' && (
              <button
                type="button"
                onClick={() => setShowPreview((v) => !v)}
                className="absolute bottom-2 right-2 flex h-8 w-8 items-center justify-center rounded-lg bg-black/70 text-white cursor-pointer"
                aria-label="Ocultar prévia"
              >
                <EyeOff className="h-4 w-4" />
              </button>
            )}
          </div>

          {mode === 'camera' && phase === 'running' && !showPreview && (
            <button
              type="button"
              onClick={() => setShowPreview(true)}
              className="inline-flex min-h-[40px] items-center gap-2 rounded-xl border border-[var(--border)] px-3 text-xs font-medium text-[var(--text-muted)] cursor-pointer"
            >
              <Eye className="h-4 w-4" />
              <span>Mostrar prévia</span>
            </button>
          )}

          {phase === 'intro' && (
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
          )}

          {phase === 'running' && (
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
          )}

          {phase === 'done' && result && (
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
          )}

          {phase === 'error' && (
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
                  onClick={() => {
                    cleanup();
                    onSwitchMode(mode === 'camera' ? 'pocket' : 'camera');
                    setPhase('intro');
                    setErrorMsg(null);
                  }}
                  className="min-h-[46px] w-full rounded-2xl border border-[var(--border)] text-sm font-medium text-[var(--text)] hover:bg-[var(--surface-subtle)] cursor-pointer"
                >
                  Trocar para {mode === 'camera' ? 'No bolso' : 'Câmera leve'}
                </button>
              </div>
            </>
          )}
        </main>
      </div>
    </div>
  );
};
