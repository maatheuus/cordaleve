import React, { useEffect, useId, useRef } from 'react';
import { X } from 'lucide-react';

interface IOSInstallDialogProps {
  open: boolean;
  onClose: () => void;
}

export const IOSInstallDialog: React.FC<IOSInstallDialogProps> = ({ open, onClose }) => {
  const dialogRef = useRef<HTMLDialogElement | null>(null);
  const titleId = useId();
  const onCloseRef = useRef(onClose);
  onCloseRef.current = onClose;

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;

    if (open && !dialog.open) {
      dialog.showModal();
    } else if (!open && dialog.open) {
      dialog.close();
    }
  }, [open]);

  // Fallback for browsers (such as older Safari) where `<dialog closedby="any">`
  // is not yet natively supported.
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
      className="m-auto w-[calc(100%-2rem)] max-w-sm rounded-3xl border border-[var(--border)] bg-[var(--surface)] p-6 text-[var(--text)] shadow-xl"
    >
      <div className="flex items-start justify-between gap-4">
        <h1 id={titleId} className="font-display text-lg font-semibold">
          Adicionar à Tela de Início
        </h1>
        <form method="dialog">
          <button
            type="submit"
            className="flex h-9 w-9 items-center justify-center rounded-full text-[var(--text-muted)] hover:bg-[var(--surface-subtle)] hover:text-[var(--text)] cursor-pointer"
            aria-label="Fechar"
          >
            <X className="h-5 w-5" />
          </button>
        </form>
      </div>
      <ol className="mt-4 space-y-3 text-sm text-[var(--text-muted)] leading-relaxed">
        <li>
          <span className="font-semibold text-[var(--text)]">1.</span> Toque no botão{' '}
          <strong className="text-[var(--text)]">Compartilhar</strong> na barra do Safari.
        </li>
        <li>
          <span className="font-semibold text-[var(--text)]">2.</span> Role para baixo e escolha{' '}
          <strong className="text-[var(--text)]">Adicionar à Tela de Início</strong>.
        </li>
        <li>
          <span className="font-semibold text-[var(--text)]">3.</span> Confirme tocando em{' '}
          <strong className="text-[var(--text)]">Adicionar</strong>.
        </li>
      </ol>
      <form method="dialog" className="mt-6">
        <button
          type="submit"
          autoFocus
          className="min-h-[44px] w-full rounded-xl bg-[var(--accent)] text-sm font-semibold text-[var(--accent-ink)] hover:bg-[var(--accent-hover)] cursor-pointer"
        >
          Entendi
        </button>
      </form>
    </dialog>
  );
};
