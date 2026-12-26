import { AppSettings, sanitizeAppSettings } from '../../domain/settings/AppSettings';
import { readStorageItem, safeJsonParse, writeStorageItem } from './safeJson';

const KEY_SETTINGS = 'cordaleve:settings';
const KEY_THEME = 'cordaleve:theme';

export const localStorageSettingsRepository = {
  load(): AppSettings {
    const savedTheme = readStorageItem(KEY_THEME);
    const raw = readStorageItem(KEY_SETTINGS);
    if (!raw) {
      return sanitizeAppSettings(null, savedTheme);
    }
    try {
      const parsed = safeJsonParse(raw);
      return sanitizeAppSettings(parsed, savedTheme);
    } catch {
      return sanitizeAppSettings(null, savedTheme);
    }
  },

  save(settings: AppSettings): void {
    const clean = sanitizeAppSettings(settings, settings.theme);
    writeStorageItem(KEY_SETTINGS, JSON.stringify(clean));
    writeStorageItem(KEY_THEME, clean.theme);
  },
};
