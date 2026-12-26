import { isRecord } from '../../domain/shared/guards';
import {
  hasMeaningfulActivity,
  sanitizeWorkoutSession,
  WorkoutSession,
} from '../../domain/workout/entities/WorkoutSession';
import { safeJsonParse } from '../storage/safeJson';

const MAX_BACKUP_BYTES = 5 * 1024 * 1024; // 5 MB DoS guard
const MAX_IMPORT_SESSIONS = 5000;

export interface BackupImportResult {
  validSessions: WorkoutSession[];
  skippedCount: number;
}

function sessionFingerprint(s: WorkoutSession): string {
  return `${s.startedAt}:${s.activeMs}:${s.estimatedJumps}:${s.mode}`;
}

export function parseWorkoutBackupJson(rawJson: string): BackupImportResult {
  if (rawJson.length > MAX_BACKUP_BYTES) {
    throw new Error('Arquivo de backup excede o limite de segurança de 5 MB.');
  }

  let parsed: unknown;
  try {
    parsed = safeJsonParse(rawJson);
  } catch {
    throw new Error('Arquivo JSON inválido ou corrompido.');
  }

  let rawList: unknown[];
  if (Array.isArray(parsed)) {
    rawList = parsed;
  } else if (isRecord(parsed) && Array.isArray(parsed.sessions)) {
    rawList = parsed.sessions;
  } else {
    throw new Error('Formato de backup não reconhecido. Use um JSON exportado pelo CordaLeve.');
  }

  const capped = rawList.slice(0, MAX_IMPORT_SESSIONS);
  const seenIds = new Set<string>();
  const seenFingerprints = new Set<string>();
  const validSessions: WorkoutSession[] = [];
  let skippedCount = rawList.length - capped.length;

  for (const item of capped) {
    const clean = sanitizeWorkoutSession(item);
    if (!clean || !hasMeaningfulActivity(clean.activeMs, clean.estimatedJumps)) {
      skippedCount += 1;
      continue;
    }

    const fp = sessionFingerprint(clean);
    if (seenIds.has(clean.id) || seenFingerprints.has(fp)) {
      skippedCount += 1;
      continue;
    }

    seenIds.add(clean.id);
    seenFingerprints.add(fp);
    validSessions.push(clean);
  }

  if (validSessions.length === 0) {
    throw new Error('Nenhum treino válido encontrado neste arquivo.');
  }

  return { validSessions, skippedCount };
}

export async function readWorkoutBackupFile(file: File): Promise<BackupImportResult> {
  if (file.size > MAX_BACKUP_BYTES) {
    throw new Error('Arquivo muito grande (máximo permitido: 5 MB).');
  }
  const text = await file.text();
  return parseWorkoutBackupJson(text);
}
