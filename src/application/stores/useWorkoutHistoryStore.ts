import { create } from 'zustand';
import { sanitizeNote } from '../../domain/shared/guards';
import {
  ActiveCheckpoint,
  hasMeaningfulActivity,
  WorkoutSession,
} from '../../domain/workout/entities/WorkoutSession';
import { readWorkoutBackupFile } from '../../infrastructure/export/WorkoutBackupImporter';
import { indexedDbWorkoutRepository } from '../../infrastructure/storage/IndexedDbWorkoutRepository';
import { localStorageCheckpointRepository } from '../../infrastructure/storage/LocalStorageCheckpointRepository';

interface BackupMergeOutcome {
  importedCount: number;
  skippedCount: number;
}

interface WorkoutHistoryStoreState {
  sessions: WorkoutSession[];
  checkpoint: ActiveCheckpoint | null;
  isHydrated: boolean;
  hydrateSessions: () => Promise<void>;
  recordCompletedSession: (session: WorkoutSession) => Promise<boolean>;
  importBackupFile: (file: File) => Promise<BackupMergeOutcome>;
  updateSessionNote: (sessionId: string, rawNote: string) => Promise<WorkoutSession | null>;
  deleteSession: (sessionId: string) => Promise<void>;
  clearAllSessions: () => Promise<void>;
  persistCheckpoint: (checkpoint: ActiveCheckpoint) => void;
  discardCheckpoint: () => void;
}

function fingerprint(s: WorkoutSession): string {
  return `${s.startedAt}:${s.activeMs}:${s.estimatedJumps}:${s.mode}`;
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

  importBackupFile: async (file) => {
    const parsed = await readWorkoutBackupFile(file);
    const current = get().sessions;
    const existingIds = new Set(current.map((s) => s.id));
    const existingFps = new Set(current.map(fingerprint));

    const toInsert: WorkoutSession[] = [];
    let duplicateCount = 0;

    for (const candidate of parsed.validSessions) {
      const fp = fingerprint(candidate);
      if (existingIds.has(candidate.id) || existingFps.has(fp)) {
        duplicateCount += 1;
        continue;
      }
      existingIds.add(candidate.id);
      existingFps.add(fp);
      toInsert.push(candidate);
    }

    if (toInsert.length > 0) {
      await indexedDbWorkoutRepository.saveMany(toInsert);
      set((state) => ({
        sessions: [...state.sessions, ...toInsert].sort(
          (a, b) => b.startedAt - a.startedAt
        ),
      }));
    }

    return {
      importedCount: toInsert.length,
      skippedCount: parsed.skippedCount + duplicateCount,
    };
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
