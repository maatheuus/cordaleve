import { create } from 'zustand';
import { sanitizeNote } from '../../domain/shared/guards';
import {
  ActiveCheckpoint,
  hasMeaningfulActivity,
  WorkoutSession,
} from '../../domain/workout/entities/WorkoutSession';
import { indexedDbWorkoutRepository } from '../../infrastructure/storage/IndexedDbWorkoutRepository';
import { localStorageCheckpointRepository } from '../../infrastructure/storage/LocalStorageCheckpointRepository';

interface WorkoutHistoryStoreState {
  sessions: WorkoutSession[];
  checkpoint: ActiveCheckpoint | null;
  isHydrated: boolean;
  hydrateSessions: () => Promise<void>;
  recordCompletedSession: (session: WorkoutSession) => Promise<boolean>;
  updateSessionNote: (sessionId: string, rawNote: string) => Promise<WorkoutSession | null>;
  deleteSession: (sessionId: string) => Promise<void>;
  clearAllSessions: () => Promise<void>;
  persistCheckpoint: (checkpoint: ActiveCheckpoint) => void;
  discardCheckpoint: () => void;
}

export const useWorkoutHistoryStore = create<WorkoutHistoryStoreState>((set, get) => ({
  sessions: [],
  checkpoint: localStorageCheckpointRepository.load(),
  isHydrated: false,

  hydrateSessions: async () => {
    if (get().isHydrated) return;
    const loaded = await indexedDbWorkoutRepository.findAll();
    set({ sessions: loaded, isHydrated: true });
  },

  recordCompletedSession: async (session) => {
    localStorageCheckpointRepository.clear();
    set({ checkpoint: null });

    if (!hasMeaningfulActivity(session.activeMs, session.estimatedJumps)) {
      return false;
    }

    await indexedDbWorkoutRepository.save(session);
    set((state) => ({
      sessions: [session, ...state.sessions.filter((s) => s.id !== session.id)],
    }));
    return true;
  },

  updateSessionNote: async (sessionId, rawNote) => {
    const target = get().sessions.find((s) => s.id === sessionId);
    if (!target) return null;

    const updated: WorkoutSession = {
      ...target,
      note: sanitizeNote(rawNote),
    };
    await indexedDbWorkoutRepository.save(updated);
    set((state) => ({
      sessions: state.sessions.map((s) => (s.id === sessionId ? updated : s)),
    }));
    return updated;
  },

  deleteSession: async (sessionId) => {
    await indexedDbWorkoutRepository.deleteById(sessionId);
    set((state) => ({
      sessions: state.sessions.filter((s) => s.id !== sessionId),
    }));
  },

  clearAllSessions: async () => {
    await indexedDbWorkoutRepository.clearAll();
    set({ sessions: [] });
  },

  persistCheckpoint: (checkpoint) => {
    localStorageCheckpointRepository.save(checkpoint);
    set({ checkpoint });
  },

  discardCheckpoint: () => {
    localStorageCheckpointRepository.clear();
    set({ checkpoint: null });
  },
}));
