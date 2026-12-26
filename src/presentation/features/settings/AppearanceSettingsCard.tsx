import React from 'react';
import { Moon, Sun } from 'lucide-react';
import { useSettingsStore } from '../../../application/stores/useSettingsStore';

export const AppearanceSettingsCard: React.FC = () => {
  const theme = useSettingsStore((s) => s.settings.theme);
  const setTheme = useSettingsStore((s) => s.setTheme);

  return (
    <section className="rounded-3xl border border-[var(--border)] bg-[var(--surface)] p-6 space-y-4">
      <h2 className="font-display text-lg font-semibold text-[var(--text)]">Aparência</h2>
      <div className="grid grid-cols-2 gap-3" role="radiogroup" aria-label="Tema da interface">
        <button
          type="button"
          role="radio"
          aria-checked={theme === 'dark'}
          onClick={() => setTheme('dark')}
          className={`min-h-[54px] flex items-center justify-center gap-2 rounded-2xl border px-4 text-sm font-semibold transition-colors cursor-pointer ${
            theme === 'dark'
              ? 'border-[var(--accent)] bg-[var(--surface-subtle)] text-[var(--text)]'
              : 'border-[var(--border)] text-[var(--text-muted)] hover:text-[var(--text)]'
          }`}
        >
          <Moon className="h-4 w-4" />
          <span>Escuro OLED</span>
        </button>
        <button
          type="button"
          role="radio"
          aria-checked={theme === 'light'}
          onClick={() => setTheme('light')}
          className={`min-h-[54px] flex items-center justify-center gap-2 rounded-2xl border px-4 text-sm font-semibold transition-colors cursor-pointer ${
            theme === 'light'
              ? 'border-[var(--accent)] bg-[var(--surface-subtle)] text-[var(--text)]'
              : 'border-[var(--border)] text-[var(--text-muted)] hover:text-[var(--text)]'
          }`}
        >
          <Sun className="h-4 w-4" />
          <span>Claro diurno</span>
        </button>
      </div>
      <p className="text-xs text-[var(--text-muted)]">
        No modo Escuro OLED, a tela do treino usa preto puro (#000000) para poupar pixels e bateria.
      </p>
    </section>
  );
};
