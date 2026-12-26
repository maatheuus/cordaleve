import React from 'react';
import {
  Activity,
  ArrowLeft,
  Camera,
  Eye,
  EyeOff,
  Gauge,
  Hand,
  Lock,
  Mic,
  MicOff,
  RefreshCw,
  Smartphone,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { SensorConnectionState } from '../../../application/hooks/useMotionSensorStream';
import { useSettingsStore } from '../../../application/stores/useSettingsStore';
import { DetectionMode } from '../../../domain/detection/types';
import { WakeLockStatus } from '../../hooks/useWakeLock';

interface WorkoutTopBarProps {
  mode: DetectionMode;
  sensorState: SensorConnectionState;
  wakeLockStatus: WakeLockStatus;
  showPreview: boolean;
  showDiagnostics: boolean;
  canQuickExit: boolean;
  onQuickExit: () => void;
  onTogglePreview: () => void;
  onToggleDiagnostics: () => void;
  onLockScreen: () => void;
}

export const WorkoutTopBar: React.FC<WorkoutTopBarProps> = ({
  mode,
  sensorState,
  wakeLockStatus,
  showPreview,
  showDiagnostics,
  canQuickExit,
  onQuickExit,
  onTogglePreview,
  onToggleDiagnostics,
  onLockScreen,
}) => {
  const cameraFacing = useSettingsStore((s) => s.settings.cameraFacing);
  const handGesturesEnabled = useSettingsStore((s) => s.settings.handGesturesEnabled);
  const voiceEnabled = useSettingsStore((s) => s.settings.voiceEnabled);
  const soundEnabled = useSettingsStore((s) => s.settings.soundEnabled);
  const pacerBpm = useSettingsStore((s) => s.settings.pacerBpm);

  const toggleHandGestures = useSettingsStore((s) => s.toggleHandGestures);
  const toggleCameraFacing = useSettingsStore((s) => s.toggleCameraFacing);
  const toggleVoice = useSettingsStore((s) => s.toggleVoice);
  const toggleSound = useSettingsStore((s) => s.toggleSound);
  const cyclePacerBpm = useSettingsStore((s) => s.cyclePacerBpm);

  return (
    <header className="h-14 shrink-0 flex items-center justify-between gap-2">
      <div className="flex items-center gap-2 text-xs font-medium text-[var(--text-muted)] truncate">
        {canQuickExit ? (
          <button
            type="button"
            onClick={onQuickExit}
            className="inline-flex min-h-[38px] items-center gap-1 rounded-xl border border-[var(--border)] bg-[var(--surface)] px-2.5 text-xs font-semibold text-[var(--text)] hover:bg-[var(--surface-subtle)] shrink-0 cursor-pointer"
            aria-label="Voltar para Início"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            <span>Voltar</span>
          </button>
        ) : null}
        {mode === 'camera' ? (
          <Camera className="h-4 w-4 shrink-0" />
        ) : (
          <Smartphone className="h-4 w-4 shrink-0" />
        )}
        <span className="truncate">
          {mode === 'camera'
            ? cameraFacing === 'user'
              ? 'Câmera frontal'
              : 'Câmera traseira'
            : 'No bolso'}
        </span>
        {wakeLockStatus === 'active' ? (
          <>
            <span aria-hidden="true">·</span>
            <span className="hidden sm:inline">Tela ativa</span>
          </>
        ) : null}
      </div>

      <div className="flex items-center gap-0.5 shrink-0">
        <button
          type="button"
          onClick={cyclePacerBpm}
          className={`inline-flex min-h-[42px] items-center justify-center gap-1 rounded-xl px-2 text-xs font-mono-tabular font-semibold transition-colors cursor-pointer ${
            pacerBpm > 0
              ? 'bg-[var(--surface-subtle)] text-[var(--accent)]'
              : 'text-[var(--text-muted)] hover:bg-[var(--surface-subtle)] hover:text-[var(--text)]'
          }`}
          aria-label={
            pacerBpm > 0
              ? `Metrônomo em ${pacerBpm} BPM (toque para alternar)`
              : 'Ativar metrônomo de cadência'
          }
          title="Metrônomo de cadência (BPM)"
        >
          <Gauge className="h-4 w-4 shrink-0" />
          {pacerBpm > 0 ? <span>{pacerBpm}</span> : null}
        </button>

        <button
          type="button"
          onClick={onLockScreen}
          className="inline-flex min-h-[42px] min-w-[42px] items-center justify-center rounded-xl text-[var(--text-muted)] hover:bg-[var(--surface-subtle)] hover:text-[var(--text)] cursor-pointer"
          aria-label="Ativar trava de toque OLED"
          title="Trava de toque OLED (tela preta)"
        >
          <Lock className="h-4 w-4" />
        </button>

        {mode === 'camera' ? (
          <button
            type="button"
            onClick={toggleHandGestures}
            className={`inline-flex min-h-[42px] min-w-[42px] items-center justify-center rounded-xl transition-colors cursor-pointer ${
              handGesturesEnabled
                ? 'bg-[var(--surface-subtle)] text-[var(--accent)]'
                : 'text-[var(--text-muted)] hover:bg-[var(--surface-subtle)] hover:text-[var(--text)]'
            }`}
            aria-label={handGesturesEnabled ? 'Desativar gestos de mão' : 'Ativar gestos de mão'}
            title="Gestos de mão (fechar pausa / abrir retoma)"
          >
            <Hand className="h-4 w-4" />
          </button>
        ) : null}

        {mode === 'camera' ? (
          <button
            type="button"
            onClick={toggleCameraFacing}
            className="inline-flex min-h-[42px] min-w-[42px] items-center justify-center rounded-xl text-[var(--text-muted)] hover:bg-[var(--surface-subtle)] hover:text-[var(--text)] cursor-pointer"
            aria-label="Alternar câmera frontal ou traseira"
            title="Trocar câmera"
          >
            <RefreshCw className="h-4 w-4" />
          </button>
        ) : null}

        {mode === 'camera' && sensorState === 'ready' ? (
          <button
            type="button"
            onClick={onTogglePreview}
            className="inline-flex min-h-[42px] min-w-[42px] items-center justify-center rounded-xl text-[var(--text-muted)] hover:bg-[var(--surface-subtle)] hover:text-[var(--text)] cursor-pointer"
            aria-label={showPreview ? 'Ocultar prévia da câmera' : 'Mostrar prévia da câmera'}
          >
            {showPreview ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
          </button>
        ) : null}

        <button
          type="button"
          onClick={onToggleDiagnostics}
          className={`inline-flex min-h-[42px] min-w-[42px] items-center justify-center rounded-xl transition-colors cursor-pointer ${
            showDiagnostics
              ? 'bg-[var(--surface-subtle)] text-[var(--accent)]'
              : 'text-[var(--text-muted)] hover:bg-[var(--surface-subtle)] hover:text-[var(--text)]'
          }`}
          aria-label={showDiagnostics ? 'Ocultar diagnóstico' : 'Mostrar diagnóstico ao vivo'}
          title="Diagnóstico do sinal"
        >
          <Activity className="h-4 w-4" />
        </button>

        <button
          type="button"
          onClick={toggleVoice}
          className="inline-flex min-h-[42px] min-w-[42px] items-center justify-center rounded-xl text-[var(--text-muted)] hover:bg-[var(--surface-subtle)] hover:text-[var(--text)] cursor-pointer"
          aria-label={voiceEnabled ? 'Desativar anúncios por voz' : 'Ativar anúncios por voz'}
          title="Voz"
        >
          {voiceEnabled ? (
            <Mic className="h-4 w-4 text-[var(--active)]" />
          ) : (
            <MicOff className="h-4 w-4" />
          )}
        </button>

        <button
          type="button"
          onClick={toggleSound}
          className="inline-flex min-h-[42px] min-w-[42px] items-center justify-center rounded-xl text-[var(--text-muted)] hover:bg-[var(--surface-subtle)] hover:text-[var(--text)] cursor-pointer"
          aria-label={soundEnabled ? 'Silenciar bipes' : 'Ativar bipes'}
          title="Bipes"
        >
          {soundEnabled ? (
            <Volume2 className="h-4 w-4 text-[var(--active)]" />
          ) : (
            <VolumeX className="h-4 w-4" />
          )}
        </button>
      </div>
    </header>
  );
};
