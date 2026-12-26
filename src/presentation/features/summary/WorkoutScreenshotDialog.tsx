import React, { useEffect, useId, useRef } from 'react';
import { Check, Copy, Download, Moon, Share2, Sun, X } from 'lucide-react';
import { useWorkoutScreenshot } from '../../../application/hooks/useWorkoutScreenshot';
import { ThemeMode } from '../../../domain/settings/AppSettings';
import { WorkoutSession } from '../../../domain/workout/entities/WorkoutSession';
import { CaptureAspectRatio } from '../../../domain/workout/value-objects/WorkoutCaptureSpec';

interface WorkoutScreenshotDialogProps {
  open: boolean;
  session: WorkoutSession;
  draftNote: string;
  aspectRatio: CaptureAspectRatio;
  cardTheme: ThemeMode;
  estimatedKcal: number | null;
  hasPersonalRecord: boolean;
  onAspectRatioChange: (ratio: CaptureAspectRatio) => void;
  onCardThemeChange: (theme: ThemeMode) => void;
  onClose: () => void;
}

export const WorkoutScreenshotDialog: React.FC<WorkoutScreenshotDialogProps> = ({
  open,
  session,
  draftNote,
  aspectRatio,
  cardTheme,
  estimatedKcal,
  hasPersonalRecord,
  onAspectRatioChange,
  onCardThemeChange,
  onClose,
}) => {
  const dialogRef = useRef<HTMLDialogElement | null>(null);
  const onCloseRef = useRef(onClose);
  onCloseRef.current = onClose;
  const titleId = useId();

  const {
    previewUrl,
    isRendering,
    feedback,
    errorMessage,
    canShare,
    canCopy,
    handleDownload,
    handleCopyImage,
    handleShareImage,
  } = useWorkoutScreenshot({
    open,
    session,
    draftNote,
    aspectRatio,
    cardTheme,
    estimatedKcal,
    hasPersonalRecord,
  });

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    if (open && !dialog.open) {
      dialog.showModal();
    } else if (!open && dialog.open) {
      dialog.close();
    }
  }, [open]);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;

    const handleNativeClose = () => {
      dialog.returnValue = '';
      onCloseRef.current();
    };
    dialog.addEventListener('close', handleNativeClose);

    if ('closedBy' in HTMLDialogElement.prototype) {
      return () => dialog.removeEventListener('close', handleNativeClose);
    }

    const handleBackdropClick = (event: MouseEvent) => {
      if (event.target !== dialog) return;
      const rect = dialog.getBoundingClientRect();
      const insideBox =
        rect.top <= event.clientY &&
        event.clientY <= rect.top + rect.height &&
        rect.left <= event.clientX &&
        event.clientX <= rect.left + rect.width;
      if (!insideBox) {
        dialog.close();
      }
    };

    dialog.addEventListener('click', handleBackdropClick);
    return () => {
      dialog.removeEventListener('close', handleNativeClose);
      dialog.removeEventListener('click', handleBackdropClick);
    };
  }, []);

  return (
    <dialog
      ref={dialogRef}
      {...({ closedby: 'any' } as Record<string, unknown>)}
      aria-labelledby={titleId}
      className="m-auto w-[calc(100%-1.5rem)] max-w-md rounded-3xl border border-[var(--border)] bg-[var(--surface)] p-5 sm:p-6 text-[var(--text)] shadow-2xl"
    >
      <div className="space-y-4">
        <div className="flex items-center justify-between gap-3">
          <h1 id={titleId} className="font-display text-lg font-bold">
            Captura do treino
          </h1>
          <form method="dialog">
            <button
              type="submit"
              className="flex h-9 w-9 items-center justify-center rounded-full text-[var(--text-muted)] hover:bg-[var(--surface-subtle)] hover:text-[var(--text)] cursor-pointer"
              aria-label="Fechar prévia da captura"
            >
              <X className="h-5 w-5" />
            </button>
          </form>
        </div>

        <div className="flex items-center justify-between gap-2">
          <div
            className="inline-flex p-1 rounded-xl bg-[var(--surface-subtle)] border border-[var(--border)]"
            role="radiogroup"
            aria-label="Formato da imagem"
          >
            {(
              [
                { id: '4:5', label: 'Card 4:5' },
                { id: '9:16', label: 'Stories 9:16' },
              ] as const
            ).map((opt) => (
              <button
                key={opt.id}
                type="button"
                role="radio"
                aria-checked={aspectRatio === opt.id}
                onClick={() => onAspectRatioChange(opt.id)}
                className={`min-h-[34px] px-3 rounded-lg text-xs font-semibold transition-colors cursor-pointer ${
                  aspectRatio === opt.id
                    ? 'bg-[var(--surface)] text-[var(--text)] shadow-sm'
                    : 'text-[var(--text-muted)] hover:text-[var(--text)]'
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>

          <div
            className="inline-flex p-1 rounded-xl bg-[var(--surface-subtle)] border border-[var(--border)]"
            role="radiogroup"
            aria-label="Tema da captura"
          >
            <button
              type="button"
              role="radio"
              aria-checked={cardTheme === 'dark'}
              onClick={() => onCardThemeChange('dark')}
              className={`min-h-[34px] inline-flex items-center gap-1.5 px-2.5 rounded-lg text-xs font-semibold transition-colors cursor-pointer ${
                cardTheme === 'dark'
                  ? 'bg-[var(--surface)] text-[var(--text)] shadow-sm'
                  : 'text-[var(--text-muted)] hover:text-[var(--text)]'
              }`}
            >
              <Moon className="h-3.5 w-3.5" />
              <span>OLED</span>
            </button>
            <button
              type="button"
              role="radio"
              aria-checked={cardTheme === 'light'}
              onClick={() => onCardThemeChange('light')}
              className={`min-h-[34px] inline-flex items-center gap-1.5 px-2.5 rounded-lg text-xs font-semibold transition-colors cursor-pointer ${
                cardTheme === 'light'
                  ? 'bg-[var(--surface)] text-[var(--text)] shadow-sm'
                  : 'text-[var(--text-muted)] hover:text-[var(--text)]'
              }`}
            >
              <Sun className="h-3.5 w-3.5" />
              <span>Claro</span>
            </button>
          </div>
        </div>

        <div className="flex items-center justify-center rounded-2xl border border-[var(--border)] bg-[var(--surface-subtle)]/70 p-3 min-h-[260px]">
          {previewUrl ? (
            <img
              src={previewUrl}
              alt="Prévia da captura do treino"
              className={`max-h-[48dvh] w-auto rounded-xl shadow-md object-contain transition-opacity duration-150 ${
                isRendering ? 'opacity-60' : 'opacity-100'
              }`}
            />
          ) : (
            <p className="text-xs text-[var(--text-muted)]">Gerando imagem em alta definição...</p>
          )}
        </div>

        {errorMessage ? (
          <p className="text-xs text-[var(--danger)] text-center">{errorMessage}</p>
        ) : feedback === 'downloaded' ? (
          <p className="text-xs text-[var(--active)] font-medium text-center">
            Imagem PNG salva no aparelho.
          </p>
        ) : feedback === 'copied' ? (
          <p className="text-xs text-[var(--active)] font-medium text-center">
            Imagem copiada para a área de transferência.
          </p>
        ) : feedback === 'shared' ? (
          <p className="text-xs text-[var(--active)] font-medium text-center">
            Captura compartilhada com sucesso.
          </p>
        ) : null}

        <div className="space-y-2.5">
          {canShare ? (
            <button
              type="button"
              disabled={!previewUrl || isRendering}
              onClick={() => void handleShareImage()}
              className="inline-flex min-h-[48px] w-full items-center justify-center gap-2 rounded-2xl bg-[var(--accent)] px-5 text-sm font-bold text-[var(--accent-ink)] hover:bg-[var(--accent-hover)] disabled:opacity-50 cursor-pointer"
            >
              <Share2 className="h-4 w-4" />
              <span>Compartilhar imagem</span>
            </button>
          ) : (
            <button
              type="button"
              disabled={!previewUrl || isRendering}
              onClick={handleDownload}
              className="inline-flex min-h-[48px] w-full items-center justify-center gap-2 rounded-2xl bg-[var(--accent)] px-5 text-sm font-bold text-[var(--accent-ink)] hover:bg-[var(--accent-hover)] disabled:opacity-50 cursor-pointer"
            >
              <Download className="h-4 w-4" />
              <span>Baixar PNG (1080p)</span>
            </button>
          )}

          <div className={`grid gap-2.5 ${canShare && canCopy ? 'grid-cols-2' : 'grid-cols-1'}`}>
            {canShare ? (
              <button
                type="button"
                disabled={!previewUrl || isRendering}
                onClick={handleDownload}
                className="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-xl border border-[var(--border)] bg-[var(--surface)] px-4 text-xs font-semibold text-[var(--text)] hover:bg-[var(--surface-subtle)] disabled:opacity-50 cursor-pointer"
              >
                <Download className="h-4 w-4" />
                <span>Baixar PNG</span>
              </button>
            ) : null}

            {canCopy ? (
              <button
                type="button"
                disabled={!previewUrl || isRendering}
                onClick={() => void handleCopyImage()}
                className="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-xl border border-[var(--border)] bg-[var(--surface)] px-4 text-xs font-semibold text-[var(--text)] hover:bg-[var(--surface-subtle)] disabled:opacity-50 cursor-pointer"
              >
                {feedback === 'copied' ? (
                  <>
                    <Check className="h-4 w-4 text-[var(--active)]" />
                    <span>Imagem copiada</span>
                  </>
                ) : (
                  <>
                    <Copy className="h-4 w-4" />
                    <span>Copiar imagem</span>
                  </>
                )}
              </button>
            ) : null}
          </div>
        </div>
      </div>
    </dialog>
  );
};
