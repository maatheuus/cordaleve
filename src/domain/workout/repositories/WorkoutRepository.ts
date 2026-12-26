import { ActiveCheckpoint, WorkoutSession } from '../entities/WorkoutSession';

export interface IWorkoutRepository {
  findAll(): Promise<WorkoutSession[]>;
  save(session: WorkoutSession): Promise<void>;
  deleteById(id: string): Promise<void>;
  clearAll(): Promise<void>;
}

export interface ICheckpointRepository {
  load(): ActiveCheckpoint | null;
  save(checkpoint: ActiveCheckpoint): void;
  clear(): void;
}
