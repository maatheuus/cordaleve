import {
  ActiveCheckpoint,
  sanitizeCheckpoint,
} from '../../domain/workout/entities/WorkoutSession';
import { ICheckpointRepository } from '../../domain/workout/repositories/WorkoutRepository';
import {
  readStorageItem,
  removeStorageItem,
  safeJsonParse,
  writeStorageItem,
} from './safeJson';

const KEY_CHECKPOINT = 'cordaleve:checkpoint';

export const localStorageCheckpointRepository: ICheckpointRepository = {
  load(): ActiveCheckpoint | null {
    const raw = readStorageItem(KEY_CHECKPOINT);
    if (!raw) return null;
    try {
      return sanitizeCheckpoint(safeJsonParse(raw));
    } catch {
      return null;
    }
  },

  save(checkpoint: ActiveCheckpoint): void {
    const clean = sanitizeCheckpoint(checkpoint);
    if (!clean) return;
    writeStorageItem(KEY_CHECKPOINT, JSON.stringify(clean));
  },

  clear(): void {
    removeStorageItem(KEY_CHECKPOINT);
  },
};
