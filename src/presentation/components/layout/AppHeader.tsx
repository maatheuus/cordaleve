import React from 'react';
import { Moon, Sun } from 'lucide-react';
import { AppTab, useNavigationStore } from '../../../application/stores/useNavigationStore';
import { useSettingsStore } from '../../../application/stores/useSettingsStore';
import { getActiveTabForRoute } from '../../../domain/navigation/AppRoute';
import { PWAInstallButton } from '../shared/PWAInstallButton';
import { isPlainLeftClick } from './BreadcrumbBar';

const NAV_ITEMS: ReadonlyArray<{ id: AppTab; label: string; href: string }> = [
  { id: 'home', label: 'Início', href: '/' },
  { id: 'history', label: 'Histórico', href: '/historico' },
  { id: 'settings', label: 'Ajustes', href: '/ajustes' },
];

export const AppHeader: React.FC = () => {
  const route = useNavigationStore((s) => s.route);
  const setTab = useNavigationStore((s) => s.setTab);
  const theme = useSettingsStore((s) => s.settings.theme);
  const toggleTheme = useSettingsStore((s) => s.toggleTheme);

  const activeTab = getActiveTabForRoute(route);
  const isRootTabPage =
    route.kind === 'home' || route.kind === 'history' || route.kind === 'settings';

  return (
    <header className="sticky top-0 z-30 border-b border-[var(--border)] bg-[var(--bg)]/90 backdrop-blur-md pt-safe">
      <div className="mx-auto flex h-14 max-w-5xl items-center justify-between gap-8 px-4 sm:px-6">
        <a
          href="/"
          onClick={(e) => {
            if (!isPlainLeftClick(e)) return;
            e.preventDefault();
            setTab('home');
          }}
          className="font-display text-xl font-bold tracking-tight text-[var(--text)] whitespace-nowrap shrink-0 cursor-pointer"
        >
          CordaLeve
        </a>

        <nav className="hidden sm:flex items-center gap-6" aria-label="Navegação principal">
          {NAV_ITEMS.map((item) => {
            const isSelected = activeTab === item.id;
            const isExactPage = isSelected && isRootTabPage;
            return (
              <a
                key={item.id}
                href={item.href}
                aria-current={isExactPage ? 'page' : undefined}
                onClick={(e) => {
                  if (!isPlainLeftClick(e)) return;
                  e.preventDefault();
                  setTab(item.id);
                }}
                className={`text-sm font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  isSelected
                    ? 'text-[var(--text)] underline decoration-[var(--accent)] decoration-2 underline-offset-8'
                    : 'text-[var(--text-muted)] hover:text-[var(--text)]'
                }`}
              >
                {item.label}
              </a>
            );
          })}
        </nav>

        <div className="flex items-center gap-2 shrink-0">
          <div className="hidden md:block">
            <PWAInstallButton compact />
          </div>
          <button
            type="button"
            onClick={toggleTheme}
            className="inline-flex min-h-[44px] min-w-[44px] items-center justify-center rounded-xl text-[var(--text-muted)] hover:bg-[var(--surface-subtle)] hover:text-[var(--text)] transition-colors cursor-pointer"
            aria-label={theme === 'dark' ? 'Ativar tema claro' : 'Ativar tema escuro OLED'}
          >
            {theme === 'dark' ? <Sun className="h-5 w-5" /> : <Moon className="h-5 w-5" />}
          </button>
        </div>
      </div>
    </header>
  );
};
