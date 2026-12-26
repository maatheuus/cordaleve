import {
  sanitizeWorkoutSession,
  WorkoutSession,
} from '../../domain/workout/entities/WorkoutSession';
import { IWorkoutRepository } from '../../domain/workout/repositories/WorkoutRepository';
import {
  readStorageItem,
  removeStorageItem,
  safeJsonParse,
  writeStorageItem,
} from './safeJson';

const DB_NAME = 'cordaleve-db';
const DB_VERSION = 1;
const STORE_SESSIONS = 'sessions';
const KEY_FALLBACK_SESSIONS = 'cordaleve:sessions_fallback';

let dbConnectionPromise: Promise<IDBDatabase> | null = null;

function openDatabase(): Promise<IDBDatabase> {
  if (dbConnectionPromise) return dbConnectionPromise;

  dbConnectionPromise = new Promise<IDBDatabase>((resolve, reject) => {
    if (typeof indexedDB === 'undefined') {
      dbConnectionPromise = null;
      reject(new Error('IndexedDB unavailable'));
      return;
    }

    const req = indexedDB.open(DB_NAME, DB_VERSION);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains(STORE_SESSIONS)) {
        db.createObjectStore(STORE_SESSIONS, { keyPath: 'id' });
      }
    };
    req.onsuccess = () => {
      const db = req.result;
      db.onversionchange = () => {
        db.close();
        dbConnectionPromise = null;
      };
      db.onclose = () => {
        dbConnectionPromise = null;
      };
      resolve(db);
    };
    req.onerror = () => {
      dbConnectionPromise = null;
      reject(req.error ?? new Error('Failed to open IndexedDB'));
    };
  });

  return dbConnectionPromise;
}

function normalizeSessionList(rawItems: unknown): WorkoutSession[] {
  if (!Array.isArray(rawItems)) return [];
  return rawItems
    .map(sanitizeWorkoutSession)
    .filter((item): item is WorkoutSession => item !== null)
    .sort((a, b) => b.startedAt - a.startedAt);
}

function readFallbackSessions(): WorkoutSession[] {
  const raw = readStorageItem(KEY_FALLBACK_SESSIONS);
  if (!raw) return [];
  try {
    return normalizeSessionList(safeJsonParse(raw));
  } catch {
    return [];
  }
}

export const indexedDbWorkoutRepository: IWorkoutRepository = {
  async findAll(): Promise<WorkoutSession[]> {
    try {
      const db = await openDatabase();
      return await new Promise<WorkoutSession[]>((resolve, reject) => {
        const tx = db.transaction(STORE_SESSIONS, 'readonly');
        const store = tx.objectStore(STORE_SESSIONS);
        const req = store.getAll();
        req.onsuccess = () => resolve(normalizeSessionList(req.result));
        req.onerror = () => reject(req.error);
      });
    } catch {
      return readFallbackSessions();
    }
  },

  async save(session: WorkoutSession): Promise<void> {
    const clean = sanitizeWorkoutSession(session);
    if (!clean) return;

    try {
      const db = await openDatabase();
      await new Promise<void>((resolve, reject) => {
        const tx = db.transaction(STORE_SESSIONS, 'readwrite');
        tx.objectStore(STORE_SESSIONS).put(clean);
        tx.oncomplete = () => resolve();
        tx.onerror = () => reject(tx.error);
      });
    } catch {
      const current = readFallbackSessions();
      const updated = [clean, ...current.filter((s) => s.id !== clean.id)];
      writeStorageItem(KEY_FALLBACK_SESSIONS, JSON.stringify(updated));
    }
  },

  async saveMany(sessions: readonly WorkoutSession[]): Promise<void> {
    const cleanList = sessions
      .map(sanitizeWorkoutSession)
      .filter((item): item is WorkoutSession => item !== null);
    if (cleanList.length === 0) return;

    try {
      const db = await openDatabase();
      await new Promise<void>((resolve, reject) => {
        const tx = db.transaction(STORE_SESSIONS, 'readwrite');
        const store = tx.objectStore(STORE_SESSIONS);
        for (const item of cleanList) {
          store.put(item);
        }
        tx.oncomplete = () => resolve();
        tx.onerror = () => reject(tx.error);
      });
    } catch {
      const current = readFallbackSessions();
      const byId = new Map<string, WorkoutSession>();
      for (const s of current) byId.set(s.id, s);
      for (const s of cleanList) byId.set(s.id, s);
      const merged = Array.from(byId.values()).sort((a, b) => b.startedAt - a.startedAt);
      writeStorageItem(KEY_FALLBACK_SESSIONS, JSON.stringify(merged));
    }
  },

  async deleteById(id: string): Promise<void> {
    try {
      const db = await openDatabase();
      await new Promise<void>((resolve, reject) => {
        const tx = db.transaction(STORE_SESSIONS, 'readwrite');
        tx.objectStore(STORE_SESSIONS).delete(id);
        tx.oncomplete = () => resolve();
        tx.onerror = () => reject(tx.error);
      });
    } catch {
      const current = readFallbackSessions();
      const updated = current.filter((s) => s.id !== id);
      writeStorageItem(KEY_FALLBACK_SESSIONS, JSON.stringify(updated));
    }
  },

  async clearAll(): Promise<void> {
    try {
      const db = await openDatabase();
      await new Promise<void>((resolve, reject) => {
        const tx = db.transaction(STORE_SESSIONS, 'readwrite');
        tx.objectStore(STORE_SESSIONS).clear();
        tx.oncomplete = () => resolve();
        tx.onerror = () => reject(tx.error);
      });
    } catch {
      // Fall through and ensure fallback storage is also cleared
    }
    removeStorageItem(KEY_FALLBACK_SESSIONS);
  },
};
