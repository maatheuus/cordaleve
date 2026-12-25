import React, { useState } from 'react';
import {
  Activity,
  Download,
  Hand,
  Mic,
  MicOff,
  Moon,
  RefreshCw,
  SlidersHorizontal,
  Sun,
  Trash2,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { sensitivityLabel } from '../lib/format';
import { exportSessionsCSV, exportSessionsJSON } from '../lib/storage';
import {
  AppSettings,
  CameraFacing,
  DetectionMode,
  ThemeMode,
  WorkoutSession,
} from '../types/workout';
import { PWAInstallButton } from './PWAInstallButton';

interface SettingsViewProps {
  settings: AppSettings;
  sessions: WorkoutSession[];
  onThemeChange: (theme: ThemeMode) => void;
  onCameraFacingChange: (facing: CameraFacing) => void;
  onPocketCountdownChange: (seconds: number) => void;
  onSensitivityChange: (value: number) => void;
  onToggleSound: () => void;
  onToggleVoice: () => void;
  onToggleHandGestures: () => void;
  onToggleDiagnosticsDefault: () => void;
  onOpenCalibrate: (mode: DetectionMode) => void;
  onClearCalibration: (mode: DetectionMode) => void;
  onClearAllData: () => void;
}

export const SettingsView: React.FC<SettingsViewProps> = ({
  settings,
  sessions,
  onThemeChange,
  onCameraFacingChange,
  onPocketCountdownChange,
  onSensitivityChange,
  onToggleSound,
  onToggleVoice,
  onToggleHandGestures,
  onToggleDiagnosticsDefault,
  onOpenCalibrate,
  onClearCalibration,
  onClearAllData,
}) => {
  const [confirmClear, setConfirmClear] = useState(false);

  const presets = [
    { label: 'Baixa', value: 0.7 },
    { label: 'Equilibrada', value: 1.0 },
    { label: 'Alta', value: 1.45 },
  ];

  return (
    <div className="space-y-6 pb-24 lg:pb-12 max-w-3xl">
      <header>
        <h1 className="font-display text-3xl font-bold text-[var(--text)]">Ajustes</h1>
        <p className="mt-1 text-sm text-[var(--text-muted)]">
          Preferências de tema, câmeras, contagem para o bolso, voz e diagnóstico.
        </p>
      </header>

      {/* Appearance */}
      <section className="rounded-3xl border border-[var(--border)] bg-[var(--surface)] p-6 space-y-4">
        <h2 className="font-display text-lg font-semibold text-[var(--text)]">Aparência</h2>
        <div className="grid grid-cols-2 gap-3" role="radiogroup" aria-label="Tema da interface">
          <button
            type="button"
            role="radio"
            aria-checked={settings.theme === 'dark'}
            onClick={() => onThemeChange('dark')}
            className={`min-h-[54px] flex items-center justify-center gap-2 rounded-2xl border px-4 text-sm font-semibold transition-colors cursor-pointer ${
              settings.theme === 'dark'
                ? 'border-[var(--accent)] bg-[var(--surface-subtle)] text-[var(--text)]'
                : 'border-[var(--border)] text-[var(--text-muted)] hover:text-[var(--text)]'
            }`}
          >
            <Moon className="h-4 w-4" />
            <span>Escuro OLED</span>
          </button>
          <button
            type="button"
            role="radio"
            aria-checked={settings.theme === 'light'}
            onClick={() => onThemeChange('light')}
            className={`min-h-[54px] flex items-center justify-center gap-2 rounded-2xl border px-4 text-sm font-semibold transition-colors cursor-pointer ${
              settings.theme === 'light'
                ? 'border-[var(--accent)] bg-[var(--surface-subtle)] text-[var(--text)]'
                : 'border-[var(--border)] text-[var(--text-muted)] hover:text-[var(--text)]'
            }`}
          >
            <Sun className="h-4 w-4" />
            <span>Claro diurno</span>
          </button>
        </div>
        <p className="text-xs text-[var(--text-muted)]">
          No modo Escuro OLED, a tela do treino usa preto puro (#000000) para poupar pixels e bateria.
        </p>
      </section>

      {/* Detection hardware & audio */}
      <section className="rounded-3xl border border-[var(--border)] bg-[var(--surface)] p-6 space-y-6">
        <div className="space-y-3">
          <div className="flex items-center justify-between gap-4">
            <label htmlFor="sensitivity-slider" className="font-display text-lg font-semibold text-[var(--text)]">
              Sensibilidade da detecção
            </label>
            <span className="font-mono-tabular text-sm font-semibold text-[var(--accent)]">
              {sensitivityLabel(settings.sensitivity)} ({settings.sensitivity.toFixed(2)}×)
            </span>
          </div>
          <input
            id="sensitivity-slider"
            type="range"
            min="0.5"
            max="1.8"
            step="0.05"
            value={settings.sensitivity}
            onChange={(e) => onSensitivityChange(parseFloat(e.target.value))}
            className="track-slider w-full cursor-pointer"
          />
          <div className="flex items-center gap-2 pt-1">
            {presets.map((p) => (
              <button
                key={p.label}
                type="button"
                onClick={() => onSensitivityChange(p.value)}
                className={`min-h-[40px] flex-1 rounded-xl border text-xs font-medium transition-colors cursor-pointer ${
                  Math.abs(settings.sensitivity - p.value) < 0.08
                    ? 'border-[var(--accent)] text-[var(--text)] bg-[var(--surface-subtle)]'
                    : 'border-[var(--border)] text-[var(--text-muted)] hover:text-[var(--text)]'
                }`}
              >
                {p.label}
              </button>
            ))}
          </div>
        </div>

        {/* Camera facing */}
        <div className="pt-5 border-t border-[var(--border)] flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <p className="text-sm font-semibold text-[var(--text)]">Câmera padrão</p>
            <p className="text-xs text-[var(--text-muted)] mt-0.5">
              A câmera traseira costuma ter exposição melhor ao sol ou em salas escuras.
            </p>
          </div>
          <button
            type="button"
            onClick={() =>
              onCameraFacingChange(settings.cameraFacing === 'user' ? 'environment' : 'user')
            }
            className="min-h-[44px] inline-flex items-center justify-center gap-2 rounded-xl border border-[var(--border)] px-4 text-sm font-semibold text-[var(--text)] hover:bg-[var(--surface-subtle)] whitespace-nowrap shrink-0 cursor-pointer"
          >
            <RefreshCw className="h-4 w-4" />
            <span>{settings.cameraFacing === 'user' ? 'Frontal' : 'Traseira'}</span>
          </button>
        </div>

        {/* Pocket countdown */}
        <div className="pt-5 border-t border-[var(--border)] flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <p className="text-sm font-semibold text-[var(--text)]">Contagem para o bolso</p>
            <p className="text-xs text-[var(--text-muted)] mt-0.5">
              Tempo para guardar o celular antes de iniciar a detecção.
            </p>
          </div>
          <div className="inline-flex gap-1.5 shrink-0">
            {[0, 5, 10].map((sec) => (
              <button
                key={sec}
                type="button"
                onClick={() => onPocketCountdownChange(sec)}
                className={`min-h-[42px] px-3.5 rounded-xl border text-xs font-semibold transition-colors whitespace-nowrap cursor-pointer ${
                  settings.pocketCountdownSec === sec
                    ? 'border-[var(--accent)] bg-[var(--surface-subtle)] text-[var(--text)]'
                    : 'border-[var(--border)] text-[var(--text-muted)] hover:text-[var(--text)]'
                }`}
              >
                {sec === 0 ? 'Off' : `${sec}s`}
              </button>
            ))}
          </div>
        </div>

        {/* Sound & voice */}
        <div className="pt-5 border-t border-[var(--border)] flex items-center justify-between gap-4">
          <div>
            <p className="text-sm font-semibold text-[var(--text)]">Bipes sonoros</p>
            <p className="text-xs text-[var(--text-muted)] mt-0.5">
              Avisa quando começar a contar, pausar e encerrar a série.
            </p>
          </div>
          <button
            type="button"
            onClick={onToggleSound}
            className={`min-h-[44px] inline-flex items-center gap-2 rounded-xl border px-4 text-sm font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              settings.soundEnabled
                ? 'border-[var(--active)] bg-[var(--active-soft)] text-[var(--text)]'
                : 'border-[var(--border)] text-[var(--text-muted)]'
            }`}
          >
            {settings.soundEnabled ? (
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
            onClick={onToggleVoice}
            className={`min-h-[44px] inline-flex items-center gap-2 rounded-xl border px-4 text-sm font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              settings.voiceEnabled
                ? 'border-[var(--active)] bg-[var(--active-soft)] text-[var(--text)]'
                : 'border-[var(--border)] text-[var(--text-muted)]'
            }`}
          >
            {settings.voiceEnabled ? (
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

        {/* Hand gestures (optional) */}
        <div className="pt-5 border-t border-[var(--border)] flex items-center justify-between gap-4">
          <div>
            <p className="text-sm font-semibold text-[var(--text)]">Gestos de mão (Câmera leve)</p>
            <p className="text-xs text-[var(--text-muted)] mt-0.5 leading-relaxed">
              Mão fechada por 1,5 s pausa; mão aberta retoma. Carrega ~7–8 MB sob demanda e roda a 3–4 fps (funciona melhor até ~1,8 m).
            </p>
          </div>
          <button
            type="button"
            onClick={onToggleHandGestures}
            aria-pressed={settings.handGesturesEnabled}
            className={`min-h-[44px] inline-flex items-center gap-2 rounded-xl border px-4 text-sm font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              settings.handGesturesEnabled
                ? 'border-[var(--accent)] bg-[var(--surface-subtle)] text-[var(--accent)]'
                : 'border-[var(--border)] text-[var(--text-muted)]'
            }`}
          >
            <Hand className="h-4 w-4" />
            <span>{settings.handGesturesEnabled ? 'Ativo' : 'Off'}</span>
          </button>
        </div>

        {/* Diagnostics default */}
        <div className="pt-5 border-t border-[var(--border)] flex items-center justify-between gap-4">
          <div>
            <p className="text-sm font-semibold text-[var(--text)]">Diagnóstico ao vivo</p>
            <p className="text-xs text-[var(--text-muted)] mt-0.5">
              Abre automaticamente o gráfico do sinal e picos ao iniciar o treino.
            </p>
          </div>
          <button
            type="button"
            onClick={onToggleDiagnosticsDefault}
            className={`min-h-[44px] inline-flex items-center gap-2 rounded-xl border px-4 text-sm font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              settings.showDiagnosticsDefault
                ? 'border-[var(--accent)] bg-[var(--surface-subtle)] text-[var(--text)]'
                : 'border-[var(--border)] text-[var(--text-muted)]'
            }`}
          >
            <Activity className="h-4 w-4" />
            <span>{settings.showDiagnosticsDefault ? 'Ativo' : 'Oculto'}</span>
          </button>
        </div>
      </section>

      {/* Per-mode calibration */}
      <section className="rounded-3xl border border-[var(--border)] bg-[var(--surface)] p-6 space-y-4">
        <h2 className="font-display text-lg font-semibold text-[var(--text)]">Calibração</h2>
        <div className="divide-y divide-[var(--border)]">
          {(['camera', 'pocket'] as const).map((m) => {
            const cal = settings.calibration[m];
            return (
              <div key={m} className="py-4 first:pt-1 last:pb-1 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div>
                  <p className="text-sm font-semibold text-[var(--text)]">
                    {m === 'camera' ? 'Câmera leve' : 'No bolso'}
                  </p>
                  <p className="text-xs text-[var(--text-muted)] mt-0.5">
                    {cal
                      ? `Calibrado em ${new Date(cal.calibratedAt).toLocaleDateString('pt-BR')} · ${cal.referenceCadence} pul/min`
                      : 'Usando limites padrão'}
                  </p>
                </div>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => onOpenCalibrate(m)}
                    className="inline-flex min-h-[42px] items-center gap-1.5 rounded-xl border border-[var(--border)] px-3.5 text-xs font-semibold text-[var(--text)] hover:bg-[var(--surface-subtle)] whitespace-nowrap cursor-pointer"
                  >
                    <SlidersHorizontal className="h-3.5 w-3.5" />
                    <span>{cal ? 'Recalibrar' : 'Calibrar 5 s'}</span>
                  </button>
                  {cal && (
                    <button
                      type="button"
                      onClick={() => onClearCalibration(m)}
                      className="min-h-[42px] px-3 rounded-xl text-xs font-medium text-[var(--text-muted)] hover:text-[var(--danger)] cursor-pointer"
                    >
                      Resetar
                    </button>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      </section>

      {/* Install PWA */}
      <section className="rounded-3xl border border-[var(--border)] bg-[var(--surface)] p-6 space-y-3">
        <h2 className="font-display text-lg font-semibold text-[var(--text)]">Aplicativo offline</h2>
        <p className="text-sm text-[var(--text-muted)] leading-relaxed">
          Adicione o CordaLeve à Tela de Início para abrir em tela cheia e treinar mesmo sem conexão.
        </p>
        <PWAInstallButton />
      </section>

      {/* Data management */}
      <section className="rounded-3xl border border-[var(--border)] bg-[var(--surface)] p-6 space-y-4">
        <div>
          <h2 className="font-display text-lg font-semibold text-[var(--text)]">Seus dados</h2>
          <p className="mt-1 text-sm text-[var(--text-muted)]">
            {sessions.length} {sessions.length === 1 ? 'treino salvo' : 'treinos salvos'} localmente neste aparelho.
          </p>
        </div>

        <div className="flex flex-wrap gap-2.5">
          <button
            type="button"
            disabled={sessions.length === 0}
            onClick={() => exportSessionsCSV(sessions)}
            className="inline-flex min-h-[44px] items-center gap-2 rounded-xl border border-[var(--border)] px-4 text-sm font-medium text-[var(--text)] hover:bg-[var(--surface-subtle)] disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer"
          >
            <Download className="h-4 w-4" />
            <span>Exportar CSV</span>
          </button>
          <button
            type="button"
            disabled={sessions.length === 0}
            onClick={() => exportSessionsJSON(sessions)}
            className="inline-flex min-h-[44px] items-center gap-2 rounded-xl border border-[var(--border)] px-4 text-sm font-medium text-[var(--text)] hover:bg-[var(--surface-subtle)] disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer"
          >
            <Download className="h-4 w-4" />
            <span>Exportar JSON</span>
          </button>
        </div>

        <div className="pt-4 border-t border-[var(--border)]">
          {confirmClear ? (
            <div className="flex flex-wrap items-center gap-2.5">
              <span className="text-sm text-[var(--danger)] font-medium">
                Apagar todo o histórico local?
              </span>
              <button
                type="button"
                onClick={() => {
                  onClearAllData();
                  setConfirmClear(false);
                }}
                className="min-h-[42px] rounded-xl bg-[var(--danger)] px-4 text-xs font-bold text-white cursor-pointer"
              >
                Sim, apagar
              </button>
              <button
                type="button"
                onClick={() => setConfirmClear(false)}
                className="min-h-[42px] rounded-xl border border-[var(--border)] px-4 text-xs font-medium text-[var(--text)] cursor-pointer"
              >
                Cancelar
              </button>
            </div>
          ) : (
            <button
              type="button"
              disabled={sessions.length === 0}
              onClick={() => setConfirmClear(true)}
              className="inline-flex min-h-[44px] items-center gap-2 rounded-xl text-sm font-medium text-[var(--danger)] hover:opacity-80 disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer"
            >
              <Trash2 className="h-4 w-4" />
              <span>Limpar histórico</span>
            </button>
          )}
        </div>
      </section>
    </div>
  );
};
