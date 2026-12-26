import React from 'react';
import { History, Home, Sliders } from 'lucide-react';
import { AppTab, useNavigationStore } from '../../../application/stores/useNavigationStore';
import { getActiveTabForRoute } from '../../../domain/navigation/AppRoute';
import { isPlainLeftClick } from './BreadcrumbBar';

const MOBILE_TABS: ReadonlyArray<{
  id: AppTab;
  label: string;
  href: string;
  Icon: typeof Home;
}> = [
  { id: 'home', label: 'Início', href: '/', Icon: Home },
  { id: 'history', label: 'Histórico', href: '/historico', Icon: History },
  { id: 'settings', label: 'Ajustes', href: '/ajustes', Icon: Sliders },
];

export const MobileTabBar: React.FC = () => {
  const route = useNavigationStore((s) => s.route);
  const setTab = useNavigationStore((s) => s.setTab);

  const activeTab = getActiveTabForRoute(route);
  const isRootTabPage =
    route.kind === 'home' || route.kind === 'history' || route.kind === 'settings';

  return (
    <nav
      aria-label="Menu inferior"
      className="sm:hidden fixed bottom-0 left-0 right-0 z-30 border-t border-[var(--border)] bg-[var(--bg)]/95 backdrop-blur-md pb-safe"
    >
      <div className="grid grid-cols-3 h-14 items-center">
        {MOBILE_TABS.map(({ id, label, href, Icon }) => {
          const active = activeTab === id;
          return (
            <a
              key={id}
              href={href}
              aria-current={active && isRootTabPage ? 'page' : undefined}
              onClick={(e) => {
                if (!isPlainLeftClick(e)) return;
                e.preventDefault();
                setTab(id);
              }}
              className={`flex min-h-[44px] flex-col items-center justify-center gap-0.5 text-[11px] font-medium transition-colors cursor-pointer ${
                active ? 'text-[var(--accent)]' : 'text-[var(--text-muted)]'
              }`}
            >
              <Icon className="h-5 w-5" strokeWidth={active ? 2.4 : 1.8} />
              <span>{label}</span>
            </a>
          );
        })}
      </div>
    </nav>
  );
};
