import React from 'react';
import {
  Activity,
  Camera,
  Eye,
  EyeOff,
  Hand,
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
  onTogglePreview: () => void;
  onToggleDiagnostics: () => void;
}

export const WorkoutTopBar: React.FC<WorkoutTopBarProps> = ({
  mode,
  sensorState,
  wakeLockStatus,
  showPreview,
  showDiagnostics,
  onTogglePreview,
  onToggleDiagnostics,
}) => {
  const cameraFacing = useSettingsStore((s) => s.settings.cameraFacing);
  const handGesturesEnabled = useSettingsStore((s) => s.settings.handGesturesEnabled);
  const voiceEnabled = useSettingsStore((s) => s.settings.voiceEnabled);
  const soundEnabled = useSettingsStore((s) => s.settings.soundEnabled);

  const toggleHandGestures = useSettingsStore((s) => s.toggleHandGestures);
  const toggleCameraFacing = useSettingsStore((s) => s.toggleCameraFacing);
  const toggleVoice = useSettingsStore((s) => s.toggleVoice);
  const toggleSound = useSettingsStore((s) => s.toggleSound);

  return (
    <header className="h-14 shrink-0 flex items-center justify-between gap-2">
      <div className="flex items-center gap-2 text-xs font-medium text-[var(--text-muted)] truncate">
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
