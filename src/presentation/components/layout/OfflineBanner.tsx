import React from 'react';
import { WifiOff } from 'lucide-react';
import { useOnlineStatus } from '../../hooks/useOnlineStatus';

export const OfflineBanner: React.FC = () => {
  const isOnline = useOnlineStatus();
  if (isOnline) return null;

  return (
    <div className="mb-5 flex items-center gap-2 rounded-xl border border-[var(--paused)]/40 bg-[var(--paused-soft)] px-4 py-2.5 text-xs font-medium text-[var(--text)]">
      <WifiOff className="h-4 w-4 shrink-0 text-[var(--paused)]" />
      <span>Sem conexão — o app segue funcionando e salvando tudo no aparelho.</span>
    </div>
  );
};
