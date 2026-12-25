import React from 'react';
import {
  ArrowRight,
  Camera,
  ChevronRight,
  Hand,
  Mic,
  MicOff,
  RefreshCw,
  RotateCcw,
  Smartphone,
  SlidersHorizontal,
  Trash2,
  Volume2,
  VolumeX,
} from 'lucide-react';
import {
  ActiveCheckpoint,
  AppSettings,
  CameraFacing,
  DetectionMode,
  WorkoutPlan,
  WorkoutSession,
} from '../types/workout';
import {
  formatDurationLabel,
  formatPlanSummary,
  formatSessionDay,
  formatTimer,
  getWeeklyStats,
} from '../lib/format';
import { WorkoutPlanPicker } from './WorkoutPlanPicker';

interface HomeViewProps {
  settings: AppSettings;
  sessions: WorkoutSession[];
  checkpoint: ActiveCheckpoint | null;
  onModeChange: (mode: DetectionMode) => void;
  onCameraFacingChange: (facing: CameraFacing) => void;
  onPlanChange: (plan: WorkoutPlan) => void;
  onToggleSound: () => void;
  onToggleVoice: () => void;
  onToggleHandGestures: () => void;
  onStartWorkout: () => void;
  onOpenCalibrate: () => void;
  onResumeCheckpoint: () => void;
  onDiscardCheckpoint: () => void;
  onOpenHistory: () => void;
  onSelectSession: (session: WorkoutSession) => void;
}

export const HomeView: React.FC<HomeViewProps> = ({
  settings,
  sessions,
  checkpoint,
  onModeChange,
  onCameraFacingChange,
  onPlanChange,
  onToggleSound,
  onToggleVoice,
  onToggleHandGestures,
  onStartWorkout,
  onOpenCalibrate,
  onResumeCheckpoint,
  onDiscardCheckpoint,
  onOpenHistory,
  onSelectSession,
}) => {
  const weekly = getWeeklyStats(sessions);
  const recent = sessions.slice(0, 4);
  const activeCal = settings.calibration[settings.mode];

  return (
    <div className="space-y-6 pb-28 lg:pb-12">
      {checkpoint && (
        <div className="rounded-2xl border border-[var(--paused)]/40 bg-[var(--paused-soft)] p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="space-y-1">
            <p className="font-display text-base font-semibold text-[var(--text)]">
              Treino interrompido encontrado
            </p>
            <p className="text-sm text-[var(--text-muted)]">
              <span className="font-mono-tabular font-medium text-[var(--text)]">
                {formatTimer(checkpoint.activeMs)}
              </span>{' '}
              ativos
              <span aria-hidden="true"> · </span>
              {checkpoint.mode === 'camera' ? 'Câmera leve' : 'No bolso'}
              <span aria-hidden="true"> · </span>
              {checkpoint.estimatedJumps} pulos
            </p>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={onResumeCheckpoint}
              className="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-xl bg-[var(--accent)] px-4 text-sm font-semibold text-[var(--accent-ink)] hover:bg-[var(--accent-hover)] whitespace-nowrap cursor-pointer"
            >
              <RotateCcw className="h-4 w-4" />
              <span>Retomar</span>
            </button>
            <button
              type="button"
              onClick={onDiscardCheckpoint}
              className="inline-flex min-h-[44px] min-w-[44px] items-center justify-center rounded-xl border border-[var(--border)] bg-[var(--surface)] text-[var(--text-muted)] hover:text-[var(--danger)] cursor-pointer"
              aria-label="Descartar treino interrompido"
            >
              <Trash2 className="h-4 w-4" />
            </button>
          </div>
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
        {/* Left column: Hero weekly total, mode selector, plan picker & primary CTA */}
        <section className="lg:col-span-7 flex flex-col justify-between gap-6">
          <div className="rounded-3xl border border-[var(--border)] bg-[var(--surface)] p-6 sm:p-8">
            <div className="flex items-center justify-between gap-3">
              <p className="text-sm font-medium text-[var(--text-muted)]">
                Tempo pulando nesta semana
              </p>
              <div className="flex items-center gap-1 shrink-0">
                <button
                  type="button"
                  onClick={onToggleVoice}
                  className="inline-flex min-h-[42px] items-center gap-1.5 rounded-xl px-2.5 text-xs font-medium text-[var(--text-muted)] hover:bg-[var(--surface-subtle)] hover:text-[var(--text)] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                  aria-label={settings.voiceEnabled ? 'Desativar anúncios por voz' : 'Ativar anúncios por voz'}
                >
                  {settings.voiceEnabled ? (
                    <Mic className="h-4 w-4 text-[var(--active)]" />
                  ) : (
                    <MicOff className="h-4 w-4" />
                  )}
                  <span className="hidden sm:inline">Voz</span>
                </button>
                <button
                  type="button"
                  onClick={onToggleSound}
                  className="inline-flex min-h-[42px] items-center gap-1.5 rounded-xl px-2.5 text-xs font-medium text-[var(--text-muted)] hover:bg-[var(--surface-subtle)] hover:text-[var(--text)] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                  aria-label={settings.soundEnabled ? 'Desativar bipes sonoros' : 'Ativar bipes sonoros'}
                >
                  {settings.soundEnabled ? (
                    <Volume2 className="h-4 w-4 text-[var(--active)]" />
                  ) : (
                    <VolumeX className="h-4 w-4" />
                  )}
                  <span className="hidden sm:inline">Bipes</span>
                </button>
              </div>
            </div>

            <div className="mt-3 flex flex-wrap items-baseline gap-x-4 gap-y-1">
              <span className="font-mono-tabular text-6xl sm:text-7xl font-bold tracking-tight text-[var(--accent)] leading-none">
                {formatTimer(weekly.weeklyActiveMs)}
              </span>
            </div>

            <div className="mt-5 flex flex-wrap items-center gap-x-3 gap-y-1 text-sm text-[var(--text-muted)]">
              <span>
                <strong className="font-mono-tabular font-semibold text-[var(--text)]">
                  {weekly.weeklySessions}
                </strong>{' '}
                {weekly.weeklySessions === 1 ? 'treino' : 'treinos'}
              </span>
              <span aria-hidden="true">·</span>
              <span>
                <strong className="font-mono-tabular font-semibold text-[var(--text)]">
                  {weekly.weeklyJumps.toLocaleString('pt-BR')}
                </strong>{' '}
                pulos estimados
              </span>
              <span aria-hidden="true">·</span>
              <span>Salvo no aparelho</span>
            </div>

            {/* 7-day minimal bar rhythm chart */}
            <div className="mt-7 pt-6 border-t border-[var(--border)]">
              <div className="flex items-end justify-between gap-2 h-24">
                {weekly.buckets.map((bucket) => {
                  const pct =
                    bucket.activeMs > 0
                      ? Math.max(12, Math.round((bucket.activeMs / weekly.maxBucketMs) * 100))
                      : 6;
                  return (
                    <div
                      key={bucket.dateKey}
                      className="flex-1 flex flex-col items-center gap-2 h-full justify-end"
                      title={`${formatDurationLabel(bucket.activeMs)} · ${bucket.jumps} pulos`}
                    >
                      <div className="w-full flex-1 flex items-end">
                        <div
                          className={`w-full rounded-lg transition-all duration-300 ${
                            bucket.activeMs > 0
                              ? bucket.isToday
                                ? 'bg-[var(--accent)]'
                                : 'bg-[var(--active)]'
                              : 'bg-[var(--surface-subtle)]'
                          }`}
                          style={{ height: `${pct}%` }}
                        />
                      </div>
                      <span
                        className={`text-xs font-medium font-mono-tabular ${
                          bucket.isToday ? 'text-[var(--text)] font-semibold' : 'text-[var(--text-muted)]'
                        }`}
                      >
                        {bucket.label}
                      </span>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>

          {/* Mode selector, Plan picker & Primary action */}
          <div className="rounded-3xl border border-[var(--border)] bg-[var(--surface)] p-5 sm:p-6 space-y-5">
            <div className="flex items-center justify-between gap-4">
              <h2 className="font-display text-lg font-semibold text-[var(--text)]">
                Como detectar
              </h2>
              <button
                type="button"
                onClick={onOpenCalibrate}
                className="inline-flex min-h-[42px] items-center gap-1.5 rounded-xl px-3 text-sm font-medium text-[var(--text-muted)] hover:bg-[var(--surface-subtle)] hover:text-[var(--text)] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                <SlidersHorizontal className="h-4 w-4" />
                <span>{activeCal ? 'Recalibrar' : 'Calibrar (5 s)'}</span>
              </button>
            </div>

            <div className="grid grid-cols-2 gap-2.5" role="radiogroup" aria-label="Modo de detecção">
              <button
                type="button"
                role="radio"
                aria-checked={settings.mode === 'camera'}
                onClick={() => onModeChange('camera')}
                className={`min-h-[54px] flex items-center justify-center gap-2.5 rounded-2xl border px-4 py-3 text-sm font-semibold transition-colors whitespace-nowrap cursor-pointer ${
                  settings.mode === 'camera'
                    ? 'border-[var(--accent)] bg-[var(--surface-subtle)] text-[var(--text)]'
                    : 'border-[var(--border)] bg-transparent text-[var(--text-muted)] hover:text-[var(--text)] hover:border-[var(--text-muted)]/40'
                }`}
              >
                <Camera className={`h-4 w-4 shrink-0 ${settings.mode === 'camera' ? 'text-[var(--accent)]' : ''}`} />
                <span>Câmera leve</span>
              </button>

              <button
                type="button"
                role="radio"
                aria-checked={settings.mode === 'pocket'}
                onClick={() => onModeChange('pocket')}
                className={`min-h-[54px] flex items-center justify-center gap-2.5 rounded-2xl border px-4 py-3 text-sm font-semibold transition-colors whitespace-nowrap cursor-pointer ${
                  settings.mode === 'pocket'
                    ? 'border-[var(--accent)] bg-[var(--surface-subtle)] text-[var(--text)]'
                    : 'border-[var(--border)] bg-transparent text-[var(--text-muted)] hover:text-[var(--text)] hover:border-[var(--text-muted)]/40'
                }`}
              >
                <Smartphone className={`h-4 w-4 shrink-0 ${settings.mode === 'pocket' ? 'text-[var(--accent)]' : ''}`} />
                <span>No bolso</span>
              </button>
            </div>

            {settings.mode === 'camera' ? (
              <div className="space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-3 text-sm text-[var(--text-muted)]">
                  <p className="flex-1 min-w-[200px] leading-relaxed">
                    Apoie o celular a 2 ou 3 metros. Análise local em 64×48 px, sem gravar vídeo.
                    {activeCal && (
                      <span className="text-[var(--active)] font-medium">
                        {' '}
                        Calibrado ({activeCal.referenceCadence} pul/min).
                      </span>
                    )}
                  </p>
                  <button
                    type="button"
                    onClick={() =>
                      onCameraFacingChange(settings.cameraFacing === 'user' ? 'environment' : 'user')
                    }
                    className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl border border-[var(--border)] px-3 text-xs font-semibold text-[var(--text)] hover:bg-[var(--surface-subtle)] whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    <RefreshCw className="h-3.5 w-3.5" />
                    <span>{settings.cameraFacing === 'user' ? 'Frontal' : 'Traseira'}</span>
                  </button>
                </div>

                <div className="flex items-center justify-between gap-3 rounded-2xl border border-[var(--border)] bg-[var(--surface-subtle)]/50 px-3.5 py-2.5">
                  <div className="min-w-0">
                    <p className="text-xs font-semibold text-[var(--text)]">
                      Gestos de mão (opcional)
                    </p>
                    <p className="text-[11px] text-[var(--text-muted)] leading-snug mt-0.5">
                      Feche a mão 1,5 s para pausar · abra para retomar (melhor até ~1,8 m).
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={onToggleHandGestures}
                    aria-pressed={settings.handGesturesEnabled}
                    className={`min-h-[38px] inline-flex items-center gap-1.5 rounded-xl border px-3 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                      settings.handGesturesEnabled
                        ? 'border-[var(--accent)] bg-[var(--surface)] text-[var(--accent)]'
                        : 'border-[var(--border)] bg-[var(--surface)] text-[var(--text-muted)]'
                    }`}
                  >
                    <Hand className="h-3.5 w-3.5" />
                    <span>{settings.handGesturesEnabled ? 'Ligado' : 'Off'}</span>
                  </button>
                </div>
              </div>
            ) : (
              <p className="text-sm leading-relaxed text-[var(--text-muted)]">
                {settings.pocketCountdownSec > 0
                  ? `Contagem de ${settings.pocketCountdownSec} s para guardar o celular no bolso.`
                  : 'Começa imediatamente ao tocar em começar.'}{' '}
                Menor consumo de bateria; mantenha a tela ligada.
                {activeCal && (
                  <span className="text-[var(--active)] font-medium">
                    {' '}
                    Calibrado ({activeCal.referenceCadence} pul/min).
                  </span>
                )}
              </p>
            )}

            <div className="pt-4 border-t border-[var(--border)] space-y-3">
              <div className="flex items-center justify-between gap-3">
                <h2 className="font-display text-base font-semibold text-[var(--text)]">
                  Estrutura do treino
                </h2>
                <span className="text-xs font-medium text-[var(--text-muted)]">
                  {formatPlanSummary(settings.plan)}
                </span>
              </div>
              <WorkoutPlanPicker plan={settings.plan} onChange={onPlanChange} />
            </div>

            {/* Primary CTA — inline on desktop/tablet */}
            <button
              type="button"
              onClick={onStartWorkout}
              className="hidden sm:flex min-h-[56px] w-full items-center justify-center gap-2.5 rounded-2xl bg-[var(--accent)] px-6 text-base font-bold text-[var(--accent-ink)] hover:bg-[var(--accent-hover)] active:scale-[0.99] transition-all cursor-pointer"
            >
              <span>Começar treino</span>
              <ArrowRight className="h-5 w-5" />
            </button>
          </div>
        </section>

        {/* Right column: Recent workouts */}
        <section className="lg:col-span-5 flex flex-col">
          <div className="flex-1 rounded-3xl border border-[var(--border)] bg-[var(--surface)] p-6 flex flex-col">
            <div className="flex items-center justify-between gap-4">
              <h2 className="font-display text-lg font-semibold text-[var(--text)]">
                Últimos treinos
              </h2>
              {sessions.length > 0 && (
                <button
                  type="button"
                  onClick={onOpenHistory}
                  className="inline-flex min-h-[44px] items-center gap-1 text-sm font-medium text-[var(--text-muted)] hover:text-[var(--text)] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                >
                  <span>Ver todos</span>
                  <ChevronRight className="h-4 w-4" />
                </button>
              )}
            </div>

            {recent.length === 0 ? (
              <div className="flex-1 flex flex-col items-center justify-center py-12 text-center space-y-3">
                <p className="font-display text-lg font-semibold text-[var(--text)]">
                  Nenhum treino salvo ainda
                </p>
                <p className="max-w-xs text-sm text-[var(--text-muted)] leading-relaxed">
                  Escolha entre treino livre, meta ou rounds HIIT e inicie sua primeira sessão.
                </p>
              </div>
            ) : (
              <ul className="mt-4 divide-y divide-[var(--border)] flex-1">
                {recent.map((session) => (
                  <li key={session.id}>
                    <button
                      type="button"
                      onClick={() => onSelectSession(session)}
                      className="w-full min-h-[68px] py-3.5 flex items-center justify-between gap-4 text-left hover:opacity-80 transition-opacity cursor-pointer"
                    >
                      <div className="min-w-0">
                        <p className="text-base font-medium text-[var(--text)] truncate">
                          {formatSessionDay(session.startedAt)}
                        </p>
                        <p className="text-xs text-[var(--text-muted)] mt-0.5 truncate">
                          {formatPlanSummary(session.plan)}
                          <span aria-hidden="true"> · </span>
                          {session.mode === 'camera' ? 'Câmera' : 'Bolso'}
                          <span aria-hidden="true"> · </span>
                          {session.estimatedJumps} pulos
                        </p>
                      </div>
                      <div className="text-right shrink-0">
                        <p className="font-mono-tabular text-base font-semibold text-[var(--text)]">
                          {formatTimer(session.activeMs)}
                        </p>
                        <p className="text-xs text-[var(--text-muted)]">pulando</p>
                      </div>
                    </button>
                  </li>
                ))}
              </ul>
            )}

            <div className="mt-6 pt-5 border-t border-[var(--border)] grid grid-cols-2 gap-4 text-xs text-[var(--text-muted)]">
              <div>
                <p className="font-semibold text-[var(--text)]">Voz em português</p>
                <p className="mt-0.5 leading-relaxed">Anuncia cada minuto, rounds, descanso e meta atingida.</p>
              </div>
              <div>
                <p className="font-semibold text-[var(--text)]">Diagnóstico ao vivo</p>
                <p className="mt-0.5 leading-relaxed">Toque no ícone de onda durante o treino para inspecionar o sinal.</p>
              </div>
            </div>
          </div>
        </section>
      </div>

      {/* Mobile thumb-zone primary CTA positioned cleanly above bottom tab bar */}
      <div className="sm:hidden fixed bottom-[76px] left-0 right-0 z-20 px-4 pointer-events-none">
        <button
          type="button"
          onClick={onStartWorkout}
          className="pointer-events-auto flex min-h-[54px] w-full items-center justify-center gap-2 rounded-2xl bg-[var(--accent)] px-6 text-base font-bold text-[var(--accent-ink)] shadow-lg shadow-black/25 active:scale-[0.98] transition-transform cursor-pointer"
        >
          <span>Começar treino</span>
          <ArrowRight className="h-5 w-5" />
        </button>
      </div>
    </div>
  );
};
