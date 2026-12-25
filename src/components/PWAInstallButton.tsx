import React, { useState } from 'react';
import { Download, Share, X } from 'lucide-react';
import { usePWAInstall } from '../hooks/usePWAInstall';

interface PWAInstallButtonProps {
  compact?: boolean;
}

export const PWAInstallButton: React.FC<PWAInstallButtonProps> = ({ compact = false }) => {
  const { isInstallable, isInstalled, isIOS, install } = usePWAInstall();
  const [showIOSGuide, setShowIOSGuide] = useState(false);

  if (isInstalled) return null;

  if (!isInstallable && !isIOS) {
    if (compact) return null;
    return (
      <div className="text-sm text-[var(--text-muted)]">
        Para instalar como app, abra no Chrome (Android/desktop) ou Safari (iPhone) e use a opção de adicionar à Tela de Início.
      </div>
    );
  }

  if (isInstallable) {
    return (
      <button
        type="button"
        onClick={() => void install()}
        className={`inline-flex min-h-[44px] items-center justify-center gap-2 rounded-xl bg-[var(--accent)] text-[var(--accent-ink)] font-semibold transition-colors hover:bg-[var(--accent-hover)] whitespace-nowrap shrink-0 cursor-pointer ${
          compact ? 'px-4 py-2 text-xs' : 'w-full px-5 py-3 text-sm'
        }`}
      >
        <Download className="h-4 w-4 shrink-0" />
        <span>Instalar app</span>
      </button>
    );
  }

  return (
    <>
      <button
        type="button"
        onClick={() => setShowIOSGuide(true)}
        className={`inline-flex min-h-[44px] items-center justify-center gap-2 rounded-xl border border-[var(--border)] bg-[var(--surface)] text-[var(--text)] font-medium transition-colors hover:bg-[var(--surface-subtle)] whitespace-nowrap shrink-0 cursor-pointer ${
          compact ? 'px-3.5 py-2 text-xs' : 'w-full px-5 py-3 text-sm'
        }`}
      >
        <Share className="h-4 w-4 shrink-0" />
        <span>Instalar no iPhone</span>
      </button>

      {showIOSGuide && (
        <div
          className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/60 p-4 backdrop-blur-sm"
          role="dialog"
          aria-modal="true"
          aria-labelledby="ios-install-title"
          onClick={() => setShowIOSGuide(false)}
        >
          <div
            className="w-full max-w-sm rounded-3xl border border-[var(--border)] bg-[var(--surface)] p-6 text-[var(--text)] shadow-xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-4">
              <h3 id="ios-install-title" className="font-display text-lg font-semibold">
                Adicionar à Tela de Início
              </h3>
              <button
                type="button"
                onClick={() => setShowIOSGuide(false)}
                className="flex h-9 w-9 items-center justify-center rounded-full text-[var(--text-muted)] hover:bg-[var(--surface-subtle)] hover:text-[var(--text)] cursor-pointer"
                aria-label="Fechar"
              >
                <X className="h-5 w-5" />
              </button>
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
            <button
              type="button"
              onClick={() => setShowIOSGuide(false)}
              className="mt-6 min-h-[44px] w-full rounded-xl bg-[var(--accent)] text-sm font-semibold text-[var(--accent-ink)] hover:bg-[var(--accent-hover)] cursor-pointer"
            >
              Entendi
            </button>
          </div>
        </div>
      )}
    </>
  );
};
