import { WorkoutPlan } from '../../domain/workout/value-objects/WorkoutPlan';

export function formatTimer(ms: number): string {
  const totalSec = Math.max(0, Math.floor(ms / 1000));
  const hours = Math.floor(totalSec / 3600);
  const mins = Math.floor((totalSec % 3600) / 60);
  const secs = totalSec % 60;
  if (hours > 0) {
    return `${hours}:${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
  }
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

export function formatDurationLabel(ms: number): string {
  const totalSec = Math.max(0, Math.floor(ms / 1000));
  if (totalSec < 60) return `${totalSec}s`;
  const mins = Math.floor(totalSec / 60);
  const secs = totalSec % 60;
  return secs > 0 ? `${mins}min ${String(secs).padStart(2, '0')}s` : `${mins}min`;
}

export function formatSessionDay(timestamp: number): string {
  const date = new Date(timestamp);
  const now = new Date();
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();
  const target = new Date(date.getFullYear(), date.getMonth(), date.getDate()).getTime();
  const diffDays = Math.round((today - target) / 86_400_000);

  if (diffDays === 0) return 'Hoje';
  if (diffDays === 1) return 'Ontem';
  const weekday = new Intl.DateTimeFormat('pt-BR', { weekday: 'long' }).format(date);
  const capitalized = weekday.charAt(0).toUpperCase() + weekday.slice(1).replace('-feira', '');
  if (diffDays < 7) return capitalized;
  return new Intl.DateTimeFormat('pt-BR', { day: '2-digit', month: 'short' }).format(date);
}

export function formatTimeOfDay(timestamp: number): string {
  return new Intl.DateTimeFormat('pt-BR', { hour: '2-digit', minute: '2-digit' }).format(
    new Date(timestamp)
  );
}

export function sensitivityLabel(value: number): string {
  if (value <= 0.78) return 'Baixa';
  if (value <= 1.25) return 'Equilibrada';
  return 'Alta';
}

export function formatPlanSummary(plan?: WorkoutPlan): string {
  if (!plan || plan.type === 'free') return 'Livre';
  if (plan.type === 'goal') {
    return plan.goalMetric === 'time'
      ? `Meta ${plan.goalMinutes} min`
      : `Meta ${plan.goalJumps} pulos`;
  }
  const work =
    plan.hiitWorkSec >= 60 && plan.hiitWorkSec % 60 === 0
      ? `${plan.hiitWorkSec / 60}min`
      : `${plan.hiitWorkSec}s`;
  return `HIIT ${plan.hiitRounds}×${work} / ${plan.hiitRestSec}s`;
}
