import React from 'react';
import { Moon, Sun } from 'lucide-react';
import { AppTab, useNavigationStore } from '../../../application/stores/useNavigationStore';
import { useSettingsStore } from '../../../application/stores/useSettingsStore';
import { PWAInstallButton } from '../shared/PWAInstallButton';

const NAV_ITEMS: ReadonlyArray<{ id: AppTab; label: string }> = [
  { id: 'home', label: 'Início' },
  { id: 'history', label: 'Histórico' },
  { id: 'settings', label: 'Ajustes' },
];

export const AppHeader: React.FC = () => {
  const tab = useNavigationStore((s) => s.tab);
  const setTab = useNavigationStore((s) => s.setTab);
  const theme = useSettingsStore((s) => s.settings.theme);
  const toggleTheme = useSettingsStore((s) => s.toggleTheme);

  return (
    <header className="sticky top-0 z-30 border-b border-[var(--border)] bg-[var(--bg)]/90 backdrop-blur-md pt-safe">
      <div className="mx-auto flex h-14 max-w-5xl items-center justify-between gap-8 px-4 sm:px-6">
        <button
          type="button"
          onClick={() => setTab('home')}
          className="font-display text-xl font-bold tracking-tight text-[var(--text)] whitespace-nowrap shrink-0 cursor-pointer"
        >
          CordaLeve
        </button>

        <nav className="hidden sm:flex items-center gap-6" aria-label="Navegação principal">
          {NAV_ITEMS.map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => setTab(item.id)}
              className={`text-sm font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                tab === item.id
                  ? 'text-[var(--text)] underline decoration-[var(--accent)] decoration-2 underline-offset-8'
                  : 'text-[var(--text-muted)] hover:text-[var(--text)]'
              }`}
            >
              {item.label}
            </button>
          ))}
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
