import React, { useState } from 'react';
import { Download, Share } from 'lucide-react';
import { usePWAInstall } from '../../hooks/usePWAInstall';
import { IOSInstallDialog } from './IOSInstallDialog';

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
      <IOSInstallDialog open={showIOSGuide} onClose={() => setShowIOSGuide(false)} />
    </>
  );
};
