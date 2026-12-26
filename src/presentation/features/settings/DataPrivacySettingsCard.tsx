import React, { useRef, useState } from 'react';
import { Download, Trash2, Upload } from 'lucide-react';
import { useWorkoutHistoryStore } from '../../../application/stores/useWorkoutHistoryStore';
import {
  exportSessionsCSV,
  exportSessionsJSON,
} from '../../../infrastructure/export/WorkoutExporter';
import { PWAInstallButton } from '../../components/shared/PWAInstallButton';

export const DataPrivacySettingsCard: React.FC = () => {
  const sessions = useWorkoutHistoryStore((s) => s.sessions);
  const clearAllSessions = useWorkoutHistoryStore((s) => s.clearAllSessions);
  const importBackupFile = useWorkoutHistoryStore((s) => s.importBackupFile);

  const [confirmClear, setConfirmClear] = useState(false);
  const [importFeedback, setImportFeedback] = useState<{
    tone: 'success' | 'error';
    text: string;
  } | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const handleConfirmClear = async () => {
    await clearAllSessions();
    setConfirmClear(false);
    setImportFeedback(null);
  };

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;

    try {
      const { importedCount, skippedCount } = await importBackupFile(file);
      if (importedCount > 0) {
        const suffix =
          skippedCount > 0 ? ` (${skippedCount} já existentes/ignorados)` : '';
        setImportFeedback({
          tone: 'success',
          text: `${importedCount} ${
            importedCount === 1 ? 'treino restaurado' : 'treinos restaurados'
          } com sucesso${suffix}.`,
        });
      } else {
        setImportFeedback({
          tone: 'success',
          text: 'Todos os treinos deste backup já estão salvos neste aparelho.',
        });
      }
    } catch (err) {
      setImportFeedback({
        tone: 'error',
        text: err instanceof Error ? err.message : 'Falha ao importar arquivo de backup.',
      });
    }
  };

  return (
    <>
      <section className="rounded-3xl border border-[var(--border)] bg-[var(--surface)] p-6 space-y-3">
        <h2 className="font-display text-lg font-semibold text-[var(--text)]">
          Aplicativo offline
        </h2>
        <p className="text-sm text-[var(--text-muted)] leading-relaxed">
          Adicione o CordaLeve à Tela de Início para abrir em tela cheia e treinar mesmo sem conexão.
        </p>
        <PWAInstallButton />
      </section>

      <section className="rounded-3xl border border-[var(--border)] bg-[var(--surface)] p-6 space-y-4">
        <div>
          <h2 className="font-display text-lg font-semibold text-[var(--text)]">Seus dados</h2>
          <p className="mt-1 text-sm text-[var(--text-muted)]">
            {sessions.length} {sessions.length === 1 ? 'treino salvo' : 'treinos salvos'} localmente neste aparelho.
          </p>
        </div>

        <input
          ref={fileInputRef}
          type="file"
          accept=".json,application/json"
          onChange={(e) => void handleFileChange(e)}
          className="hidden"
        />

        <div className="flex flex-wrap gap-2.5">
          <button
            type="button"
            disabled={sessions.length === 0}
            onClick={() => exportSessionsCSV(sessions)}
            className="inline-flex min-h-[44px] items-center gap-2 rounded-xl border border-[var(--border)] px-4 text-sm font-medium text-[var(--text)] hover:bg-[var(--surface-subtle)] disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer"
          >
            <Download className="h-4 w-4" />
            <span>Exportar CSV</span>
          </button>
          <button
            type="button"
            disabled={sessions.length === 0}
            onClick={() => exportSessionsJSON(sessions)}
            className="inline-flex min-h-[44px] items-center gap-2 rounded-xl border border-[var(--border)] px-4 text-sm font-medium text-[var(--text)] hover:bg-[var(--surface-subtle)] disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer"
          >
            <Download className="h-4 w-4" />
            <span>Exportar JSON</span>
          </button>
          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            className="inline-flex min-h-[44px] items-center gap-2 rounded-xl border border-[var(--border)] px-4 text-sm font-medium text-[var(--text)] hover:bg-[var(--surface-subtle)] cursor-pointer"
          >
            <Upload className="h-4 w-4" />
            <span>Importar JSON</span>
          </button>
        </div>

        {importFeedback ? (
          <p
            className={`text-xs font-medium ${
              importFeedback.tone === 'success'
                ? 'text-[var(--active)]'
                : 'text-[var(--danger)]'
            }`}
          >
            {importFeedback.text}
          </p>
        ) : null}

        <div className="pt-4 border-t border-[var(--border)]">
          {confirmClear ? (
            <div className="flex flex-wrap items-center gap-2.5">
              <span className="text-sm text-[var(--danger)] font-medium">
                Apagar todo o histórico local?
              </span>
              <button
                type="button"
                onClick={() => void handleConfirmClear()}
                className="min-h-[42px] rounded-xl bg-[var(--danger)] px-4 text-xs font-bold text-white cursor-pointer"
              >
                Sim, apagar
              </button>
              <button
                type="button"
                onClick={() => setConfirmClear(false)}
                className="min-h-[42px] rounded-xl border border-[var(--border)] px-4 text-xs font-medium text-[var(--text)] cursor-pointer"
              >
                Cancelar
              </button>
            </div>
          ) : (
            <button
              type="button"
              disabled={sessions.length === 0}
              onClick={() => setConfirmClear(true)}
              className="inline-flex min-h-[44px] items-center gap-2 rounded-xl text-sm font-medium text-[var(--danger)] hover:opacity-80 disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer"
            >
              <Trash2 className="h-4 w-4" />
              <span>Limpar histórico</span>
            </button>
          )}
        </div>
      </section>
    </>
  );
};
