import React from 'react';
import { Activity, Hand, Mic, MicOff, RefreshCw, Volume2, VolumeX } from 'lucide-react';
import { useSettingsStore } from '../../../application/stores/useSettingsStore';
import {
  POCKET_COUNTDOWN_OPTIONS,
  SENSITIVITY_LIMITS,
  SENSITIVITY_PRESETS,
} from '../../../domain/settings/AppSettings';
import { sensitivityLabel } from '../../formatters/workoutFormatters';

export const DetectionAudioSettingsCard: React.FC = () => {
  const sensitivity = useSettingsStore((s) => s.settings.sensitivity);
  const cameraFacing = useSettingsStore((s) => s.settings.cameraFacing);
  const pocketCountdownSec = useSettingsStore((s) => s.settings.pocketCountdownSec);
  const soundEnabled = useSettingsStore((s) => s.settings.soundEnabled);
  const voiceEnabled = useSettingsStore((s) => s.settings.voiceEnabled);
  const handGesturesEnabled = useSettingsStore((s) => s.settings.handGesturesEnabled);
  const showDiagnosticsDefault = useSettingsStore((s) => s.settings.showDiagnosticsDefault);

  const setSensitivity = useSettingsStore((s) => s.setSensitivity);
  const toggleCameraFacing = useSettingsStore((s) => s.toggleCameraFacing);
  const setPocketCountdown = useSettingsStore((s) => s.setPocketCountdown);
  const toggleSound = useSettingsStore((s) => s.toggleSound);
  const toggleVoice = useSettingsStore((s) => s.toggleVoice);
  const toggleHandGestures = useSettingsStore((s) => s.toggleHandGestures);
  const toggleDiagnosticsDefault = useSettingsStore((s) => s.toggleDiagnosticsDefault);

  return (
    <section className="rounded-3xl border border-[var(--border)] bg-[var(--surface)] p-6 space-y-6">
      <div className="space-y-3">
        <div className="flex items-center justify-between gap-4">
          <label
            htmlFor="sensitivity-slider"
            className="font-display text-lg font-semibold text-[var(--text)]"
          >
            Sensibilidade da detecção
          </label>
          <span className="font-mono-tabular text-sm font-semibold text-[var(--accent)]">
            {sensitivityLabel(sensitivity)} ({sensitivity.toFixed(2)}×)
          </span>
        </div>
        <input
          id="sensitivity-slider"
          type="range"
          min={SENSITIVITY_LIMITS.min}
          max={SENSITIVITY_LIMITS.max}
          step={SENSITIVITY_LIMITS.step}
          value={sensitivity}
          onChange={(e) => setSensitivity(parseFloat(e.target.value))}
          className="track-slider w-full cursor-pointer"
        />
        <div className="flex items-center gap-2 pt-1">
          {SENSITIVITY_PRESETS.map((p) => (
            <button
              key={p.label}
              type="button"
              onClick={() => setSensitivity(p.value)}
              className={`min-h-[40px] flex-1 rounded-xl border text-xs font-medium transition-colors cursor-pointer ${
                Math.abs(sensitivity - p.value) < 0.08
                  ? 'border-[var(--accent)] text-[var(--text)] bg-[var(--surface-subtle)]'
                  : 'border-[var(--border)] text-[var(--text-muted)] hover:text-[var(--text)]'
              }`}
            >
              {p.label}
            </button>
          ))}
        </div>
      </div>

      <div className="pt-5 border-t border-[var(--border)] flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <p className="text-sm font-semibold text-[var(--text)]">Câmera padrão</p>
          <p className="text-xs text-[var(--text-muted)] mt-0.5">
            A câmera traseira costuma ter exposição melhor ao sol ou em salas escuras.
          </p>
        </div>
        <button
          type="button"
          onClick={toggleCameraFacing}
          className="min-h-[44px] inline-flex items-center justify-center gap-2 rounded-xl border border-[var(--border)] px-4 text-sm font-semibold text-[var(--text)] hover:bg-[var(--surface-subtle)] whitespace-nowrap shrink-0 cursor-pointer"
        >
          <RefreshCw className="h-4 w-4" />
          <span>{cameraFacing === 'user' ? 'Frontal' : 'Traseira'}</span>
        </button>
      </div>

      <div className="pt-5 border-t border-[var(--border)] flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <p className="text-sm font-semibold text-[var(--text)]">Contagem para o bolso</p>
          <p className="text-xs text-[var(--text-muted)] mt-0.5">
            Tempo para guardar o celular antes de iniciar a detecção.
          </p>
        </div>
        <div className="inline-flex gap-1.5 shrink-0">
          {POCKET_COUNTDOWN_OPTIONS.map((sec) => (
            <button
              key={sec}
              type="button"
              onClick={() => setPocketCountdown(sec)}
              className={`min-h-[42px] px-3.5 rounded-xl border text-xs font-semibold transition-colors whitespace-nowrap cursor-pointer ${
                pocketCountdownSec === sec
                  ? 'border-[var(--accent)] bg-[var(--surface-subtle)] text-[var(--text)]'
                  : 'border-[var(--border)] text-[var(--text-muted)] hover:text-[var(--text)]'
              }`}
            >
              {sec === 0 ? 'Off' : `${sec}s`}
            </button>
          ))}
        </div>
      </div>

      <div className="pt-5 border-t border-[var(--border)] flex items-center justify-between gap-4">
        <div>
          <p className="text-sm font-semibold text-[var(--text)]">Bipes sonoros</p>
          <p className="text-xs text-[var(--text-muted)] mt-0.5">
            Avisa quando começar a contar, pausar e encerrar a série.
          </p>
        </div>
        <button
          type="button"
          onClick={toggleSound}
          className={`min-h-[44px] inline-flex items-center gap-2 rounded-xl border px-4 text-sm font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
            soundEnabled
              ? 'border-[var(--active)] bg-[var(--active-soft)] text-[var(--text)]'
              : 'border-[var(--border)] text-[var(--text-muted)]'
          }`}
        >
          {soundEnabled ? (
            <>
              <Volume2 className="h-4 w-4 text-[var(--active)]" />
              <span>Ligado</span>
            </>
          ) : (
            <>
              <VolumeX className="h-4 w-4" />
              <span>Mudo</span>
            </>
          )}
        </button>
      </div>

      <div className="pt-5 border-t border-[var(--border)] flex items-center justify-between gap-4">
        <div>
          <p className="text-sm font-semibold text-[var(--text)]">Anúncios por voz</p>
          <p className="text-xs text-[var(--text-muted)] mt-0.5">
            Fala cada minuto pulado, rounds, descanso e meta atingida em português.
          </p>
        </div>
        <button
          type="button"
          onClick={toggleVoice}
          className={`min-h-[44px] inline-flex items-center gap-2 rounded-xl border px-4 text-sm font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
            voiceEnabled
              ? 'border-[var(--active)] bg-[var(--active-soft)] text-[var(--text)]'
              : 'border-[var(--border)] text-[var(--text-muted)]'
          }`}
        >
          {voiceEnabled ? (
            <>
              <Mic className="h-4 w-4 text-[var(--active)]" />
              <span>Ligada</span>
            </>
          ) : (
            <>
              <MicOff className="h-4 w-4" />
              <span>Muda</span>
            </>
          )}
        </button>
      </div>

      <div className="pt-5 border-t border-[var(--border)] flex items-center justify-between gap-4">
        <div>
          <p className="text-sm font-semibold text-[var(--text)]">Gestos de mão (Câmera leve)</p>
          <p className="text-xs text-[var(--text-muted)] mt-0.5 leading-relaxed">
            Mão fechada por 1,5 s pausa; mão aberta retoma. Carrega ~7–8 MB sob demanda e roda a 3–4 fps (funciona melhor até ~1,8 m).
          </p>
        </div>
        <button
          type="button"
          onClick={toggleHandGestures}
          aria-pressed={handGesturesEnabled}
          className={`min-h-[44px] inline-flex items-center gap-2 rounded-xl border px-4 text-sm font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
            handGesturesEnabled
              ? 'border-[var(--accent)] bg-[var(--surface-subtle)] text-[var(--accent)]'
              : 'border-[var(--border)] text-[var(--text-muted)]'
          }`}
        >
          <Hand className="h-4 w-4" />
          <span>{handGesturesEnabled ? 'Ativo' : 'Off'}</span>
        </button>
      </div>

      <div className="pt-5 border-t border-[var(--border)] flex items-center justify-between gap-4">
        <div>
          <p className="text-sm font-semibold text-[var(--text)]">Diagnóstico ao vivo</p>
          <p className="text-xs text-[var(--text-muted)] mt-0.5">
            Abre automaticamente o gráfico do sinal e picos ao iniciar o treino.
          </p>
        </div>
        <button
          type="button"
          onClick={toggleDiagnosticsDefault}
          className={`min-h-[44px] inline-flex items-center gap-2 rounded-xl border px-4 text-sm font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
            showDiagnosticsDefault
              ? 'border-[var(--accent)] bg-[var(--surface-subtle)] text-[var(--text)]'
              : 'border-[var(--border)] text-[var(--text-muted)]'
          }`}
        >
          <Activity className="h-4 w-4" />
          <span>{showDiagnosticsDefault ? 'Ativo' : 'Oculto'}</span>
        </button>
      </div>
    </section>
  );
};
