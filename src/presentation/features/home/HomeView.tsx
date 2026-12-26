import React from 'react';
import { ArrowRight } from 'lucide-react';
import { useNavigationStore } from '../../../application/stores/useNavigationStore';
import { DetectionSetupCard } from './DetectionSetupCard';
import { InterruptedWorkoutBanner } from './InterruptedWorkoutBanner';
import { RecentWorkoutsCard } from './RecentWorkoutsCard';
import { WeeklyProgressCard } from './WeeklyProgressCard';

export const HomeView: React.FC = () => {
  const startNewWorkout = useNavigationStore((s) => s.startNewWorkout);

  return (
    <div className="space-y-6 pb-28 lg:pb-12">
      <InterruptedWorkoutBanner />

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
        <section className="lg:col-span-7 flex flex-col justify-between gap-6">
          <WeeklyProgressCard />
          <DetectionSetupCard />
        </section>

        <section className="lg:col-span-5 flex flex-col">
          <RecentWorkoutsCard />
        </section>
      </div>

      <div className="sm:hidden fixed bottom-[76px] left-0 right-0 z-20 px-4 pointer-events-none">
        <button
          type="button"
          onClick={startNewWorkout}
          className="pointer-events-auto flex min-h-[54px] w-full items-center justify-center gap-2 rounded-2xl bg-[var(--accent)] px-6 text-base font-bold text-[var(--accent-ink)] shadow-lg shadow-black/25 active:scale-[0.98] transition-transform cursor-pointer"
        >
          <span>Começar treino</span>
          <ArrowRight className="h-5 w-5" />
        </button>
      </div>
    </div>
  );
};
