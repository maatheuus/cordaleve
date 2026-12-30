import React from 'react';
import { Download } from 'lucide-react';
import { usePWAInstall } from '../../hooks/usePWAInstall';

interface InstallAppButtonProps {
  compact?: boolean;
  className?: string;
}

export const InstallAppButton: React.FC<InstallAppButtonProps> = ({
  compact = false,
  className = '',
}) => {
  const { isInstallable, isInstalled, install } = usePWAInstall();

  if (isInstalled || !isInstallable) {
    return null;
  }

  return (
    <button
      type="button"
      onClick={() => void install()}
      className={`inline-flex min-h-[42px] items-center justify-center gap-1.5 rounded-xl border border-[var(--border)] bg-[var(--surface)] text-[var(--text)] font-medium transition-colors hover:bg-[var(--surface-subtle)] hover:border-[var(--accent)]/60 whitespace-nowrap shrink-0 cursor-pointer ${
        compact ? 'px-3 py-1.5 text-xs' : 'px-4 py-2 text-sm'
      } ${className}`}
      aria-label="Instalar aplicativo CordaLeve"
    >
      <Download className="h-3.5 w-3.5 shrink-0 text-[var(--accent)]" aria-hidden="true" />
      <span>Instalar app</span>
    </button>
  );
};
