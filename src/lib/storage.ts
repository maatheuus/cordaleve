import {
  ActiveCheckpoint,
  AppSettings,
  ThemeMode,
  WorkoutSession,
} from '../types/workout';

const DB_NAME = 'cordaleve-db';
const DB_VERSION = 1;
const STORE_SESSIONS = 'sessions';

const KEY_SETTINGS = 'cordaleve:settings';
const KEY_THEME = 'cordaleve:theme';
const KEY_CHECKPOINT = 'cordaleve:checkpoint';
const KEY_FALLBACK_SESSIONS = 'cordaleve:sessions_fallback';

const DEFAULT_PLAN = {
  type: 'free' as const,
  goalMetric: 'time' as const,
  goalMinutes: 10,
  goalJumps: 500,
  hiitRounds: 5,
  hiitWorkSec: 60,
  hiitRestSec: 30,
};

const DEFAULT_SETTINGS: AppSettings = {
  theme: 'dark',
  mode: 'camera',
  cameraFacing: 'user',
  pocketCountdownSec: 5,
  sensitivity: 1.0,
  soundEnabled: true,
  voiceEnabled: true,
  handGesturesEnabled: false,
  showDiagnosticsDefault: false,
  plan: DEFAULT_PLAN,
  calibration: {},
};

function openDB(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    if (typeof indexedDB === 'undefined') {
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
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error ?? new Error('Failed to open DB'));
  });
}

export function loadSettings(): AppSettings {
  try {
    const raw = localStorage.getItem(KEY_SETTINGS);
    const savedTheme = localStorage.getItem(KEY_THEME) as ThemeMode | null;
    if (!raw) {
      return {
        ...DEFAULT_SETTINGS,
        theme: savedTheme === 'light' || savedTheme === 'dark' ? savedTheme : 'dark',
      };
    }
    const parsed = JSON.parse(raw) as Partial<AppSettings>;
    return {
      ...DEFAULT_SETTINGS,
      ...parsed,
      theme:
        parsed.theme === 'light' || parsed.theme === 'dark'
          ? parsed.theme
          : savedTheme === 'light' || savedTheme === 'dark'
            ? savedTheme
            : 'dark',
      plan: {
        ...DEFAULT_PLAN,
        ...(parsed.plan ?? {}),
      },
      calibration: parsed.calibration ?? {},
    };
  } catch {
    return { ...DEFAULT_SETTINGS };
  }
}

export function saveSettings(settings: AppSettings) {
  try {
    localStorage.setItem(KEY_SETTINGS, JSON.stringify(settings));
    localStorage.setItem(KEY_THEME, settings.theme);
  } catch {
    // Ignore storage quota errors
  }
}

export function applyThemeToDocument(theme: ThemeMode) {
  const root = document.documentElement;
  if (theme === 'dark') {
    root.classList.add('dark');
  } else {
    root.classList.remove('dark');
  }
  const meta = document.querySelector('meta[name="theme-color"]');
  if (meta) {
    meta.setAttribute('content', theme === 'dark' ? '#000000' : '#F6F5F0');
  }
}

export async function loadSessions(): Promise<WorkoutSession[]> {
  try {
    const db = await openDB();
    return await new Promise<WorkoutSession[]>((resolve, reject) => {
      const tx = db.transaction(STORE_SESSIONS, 'readonly');
      const store = tx.objectStore(STORE_SESSIONS);
      const req = store.getAll();
      req.onsuccess = () => {
        const list = (req.result as WorkoutSession[]) ?? [];
        list.sort((a, b) => b.startedAt - a.startedAt);
        resolve(list);
      };
      req.onerror = () => reject(req.error);
    });
  } catch {
    try {
      const raw = localStorage.getItem(KEY_FALLBACK_SESSIONS);
      const list = raw ? (JSON.parse(raw) as WorkoutSession[]) : [];
      return list.sort((a, b) => b.startedAt - a.startedAt);
    } catch {
      return [];
    }
  }
}

export async function saveSession(session: WorkoutSession): Promise<void> {
  try {
    const db = await openDB();
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(STORE_SESSIONS, 'readwrite');
      tx.objectStore(STORE_SESSIONS).put(session);
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
  } catch {
    try {
      const current = await loadSessions();
      const updated = [session, ...current.filter((s) => s.id !== session.id)];
      localStorage.setItem(KEY_FALLBACK_SESSIONS, JSON.stringify(updated));
    } catch {
      // ignore
    }
  }
}

export async function deleteSession(id: string): Promise<void> {
  try {
    const db = await openDB();
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(STORE_SESSIONS, 'readwrite');
      tx.objectStore(STORE_SESSIONS).delete(id);
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
  } catch {
    try {
      const current = await loadSessions();
      const updated = current.filter((s) => s.id !== id);
      localStorage.setItem(KEY_FALLBACK_SESSIONS, JSON.stringify(updated));
    } catch {
      // ignore
    }
  }
}

export async function clearAllSessions(): Promise<void> {
  try {
    const db = await openDB();
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(STORE_SESSIONS, 'readwrite');
      tx.objectStore(STORE_SESSIONS).clear();
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
  } catch {
    // ignore
  }
  try {
    localStorage.removeItem(KEY_FALLBACK_SESSIONS);
  } catch {
    // ignore
  }
}

export function saveCheckpoint(cp: ActiveCheckpoint) {
  try {
    localStorage.setItem(KEY_CHECKPOINT, JSON.stringify(cp));
  } catch {
    // ignore
  }
}

export function loadCheckpoint(): ActiveCheckpoint | null {
  try {
    const raw = localStorage.getItem(KEY_CHECKPOINT);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as ActiveCheckpoint;
    if (!parsed || typeof parsed.startedAt !== 'number') return null;
    return parsed;
  } catch {
    return null;
  }
}

export function clearCheckpoint() {
  try {
    localStorage.removeItem(KEY_CHECKPOINT);
  } catch {
    // ignore
  }
}

export function exportSessionsCSV(sessions: WorkoutSession[]) {
  const header = [
    'data',
    'modo',
    'tempo_ativo_seg',
    'tempo_total_seg',
    'pulos_estimados',
    'cadencia_media_ppm',
    'series',
    'pausas',
    'nota',
  ].join(',');
  const rows = sessions.map((s) =>
    [
      new Date(s.startedAt).toISOString(),
      s.mode === 'camera' ? 'camera_leve' : 'no_bolso',
      Math.round(s.activeMs / 1000),
      Math.round(s.elapsedMs / 1000),
      s.estimatedJumps,
      s.avgCadence,
      s.sets.length,
      s.pausesCount,
      `"${(s.note ?? '').replace(/"/g, '""')}"`,
    ].join(',')
  );
  const blob = new Blob([[header, ...rows].join('\n')], { type: 'text/csv;charset=utf-8;' });
  triggerDownload(blob, `cordaleve-treinos-${new Date().toISOString().slice(0, 10)}.csv`);
}

export function exportSessionsJSON(sessions: WorkoutSession[]) {
  const blob = new Blob([JSON.stringify(sessions, null, 2)], { type: 'application/json' });
  triggerDownload(blob, `cordaleve-treinos-${new Date().toISOString().slice(0, 10)}.json`);
}

function triggerDownload(blob: Blob, filename: string) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}
