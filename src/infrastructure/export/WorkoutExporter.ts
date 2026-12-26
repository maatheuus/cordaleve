import { WorkoutSession } from '../../domain/workout/entities/WorkoutSession';

// Leading characters that spreadsheet software (Excel, Google Sheets, LibreOffice)
// can interpret as executable formulas / DDE commands (OWASP CSV Injection).
const FORMULA_PREFIX_RE = /^[\s]*[=+\-@\t\r]/;

export function sanitizeCsvTextCell(raw: string): string {
  const normalized = raw
    .replace(/[\r\n]+/g, ' ')
    .replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g, '')
    .trim();

  const neutralized = FORMULA_PREFIX_RE.test(normalized) ? `'${normalized}` : normalized;
  const escaped = neutralized.replace(/"/g, '""');
  return `"${escaped}"`;
}

function safeDateStamp(): string {
  return new Date().toISOString().slice(0, 10).replace(/[^0-9-]/g, '');
}

function triggerBlobDownload(blob: Blob, filename: string): void {
  if (typeof document === 'undefined') return;
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = filename;
  anchor.rel = 'noopener';
  document.body.appendChild(anchor);
  anchor.click();
  document.body.removeChild(anchor);
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export function exportSessionsCSV(sessions: readonly WorkoutSession[]): void {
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
      Math.max(0, Math.round(s.activeMs / 1000)),
      Math.max(0, Math.round(s.elapsedMs / 1000)),
      Math.max(0, Math.round(s.estimatedJumps)),
      Math.max(0, Math.round(s.avgCadence)),
      s.sets.length,
      Math.max(0, Math.round(s.pausesCount)),
      sanitizeCsvTextCell(s.note ?? ''),
    ].join(',')
  );

  const blob = new Blob([[header, ...rows].join('\n')], {
    type: 'text/csv;charset=utf-8;',
  });
  triggerBlobDownload(blob, `cordaleve-treinos-${safeDateStamp()}.csv`);
}

export function exportSessionsJSON(sessions: readonly WorkoutSession[]): void {
  const blob = new Blob([JSON.stringify(sessions, null, 2)], {
    type: 'application/json;charset=utf-8;',
  });
  triggerBlobDownload(blob, `cordaleve-treinos-${safeDateStamp()}.json`);
}
