import React from 'react';
import { History, Home, Sliders } from 'lucide-react';
import { AppTab, useNavigationStore } from '../../../application/stores/useNavigationStore';

const MOBILE_TABS: ReadonlyArray<{
  id: AppTab;
  label: string;
  Icon: typeof Home;
}> = [
  { id: 'home', label: 'Início', Icon: Home },
  { id: 'history', label: 'Histórico', Icon: History },
  { id: 'settings', label: 'Ajustes', Icon: Sliders },
];

export const MobileTabBar: React.FC = () => {
  const tab = useNavigationStore((s) => s.tab);
  const setTab = useNavigationStore((s) => s.setTab);

  return (
    <nav
      aria-label="Menu inferior"
      className="sm:hidden fixed bottom-0 left-0 right-0 z-30 border-t border-[var(--border)] bg-[var(--bg)]/95 backdrop-blur-md pb-safe"
    >
      <div className="grid grid-cols-3 h-14 items-center">
        {MOBILE_TABS.map(({ id, label, Icon }) => {
          const active = tab === id;
          return (
            <button
              key={id}
              type="button"
              onClick={() => setTab(id)}
              className={`flex min-h-[44px] flex-col items-center justify-center gap-0.5 text-[11px] font-medium transition-colors cursor-pointer ${
                active ? 'text-[var(--accent)]' : 'text-[var(--text-muted)]'
              }`}
            >
              <Icon className="h-5 w-5" strokeWidth={active ? 2.4 : 1.8} />
              <span>{label}</span>
            </button>
          );
        })}
      </div>
    </nav>
  );
};
