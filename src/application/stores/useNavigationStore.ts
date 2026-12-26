import { create } from 'zustand';
import { DetectionMode } from '../../domain/detection/types';
import {
  ActiveCheckpoint,
  WorkoutSession,
} from '../../domain/workout/entities/WorkoutSession';

export type AppTab = 'home' | 'history' | 'settings';

export type AppScreen = 'main' | 'calibrate' | 'workout' | 'summary';

export interface ActiveSummaryState {
  session: WorkoutSession;
  isNew: boolean;
}

interface NavigationStoreState {
  tab: AppTab;
  screen: AppScreen;
  calibrateMode: DetectionMode;
  activeSummary: ActiveSummaryState | null;
  resumeTarget: ActiveCheckpoint | null;
  setTab: (tab: AppTab) => void;
  startNewWorkout: () => void;
  resumeWorkout: (checkpoint: ActiveCheckpoint) => void;
  abortWorkout: () => void;
  openCalibration: (mode: DetectionMode) => void;
  setCalibrateMode: (mode: DetectionMode) => void;
  closeCalibration: () => void;
  openSessionSummary: (session: WorkoutSession, isNew: boolean) => void;
  syncActiveSummary: (session: WorkoutSession) => void;
  closeSummary: () => void;
}

export const useNavigationStore = create<NavigationStoreState>((set) => ({
  tab: 'home',
  screen: 'main',
  calibrateMode: 'camera',
  activeSummary: null,
  resumeTarget: null,

  setTab: (tab) => set({ tab, screen: 'main' }),

  startNewWorkout: () =>
    set({
      resumeTarget: null,
      screen: 'workout',
    }),

  resumeWorkout: (checkpoint) =>
    set({
      resumeTarget: checkpoint,
      screen: 'workout',
    }),

  abortWorkout: () =>
    set({
      resumeTarget: null,
      screen: 'main',
    }),

  openCalibration: (mode) =>
    set({
      calibrateMode: mode,
      screen: 'calibrate',
    }),

  setCalibrateMode: (calibrateMode) => set({ calibrateMode }),

  closeCalibration: () => set({ screen: 'main' }),

  openSessionSummary: (session, isNew) =>
    set({
      activeSummary: { session, isNew },
      resumeTarget: null,
      screen: 'summary',
    }),

  syncActiveSummary: (session) =>
    set((state) =>
      state.activeSummary && state.activeSummary.session.id === session.id
        ? { activeSummary: { ...state.activeSummary, session } }
        : state
    ),

  closeSummary: () =>
    set({
      activeSummary: null,
      screen: 'main',
    }),
}));
