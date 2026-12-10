import { useCallback, useEffect, useState } from 'react';

export interface AppSettings {
  darkMode: boolean;
  highContrast: boolean;
  largeText: boolean;
  colorblindMode: boolean;
  autoReadVenue: boolean;
}

const SETTINGS_STORAGE_KEY = 'eriste_settings_v2';

const DEFAULT_SETTINGS: AppSettings = {
  darkMode: false,
  highContrast: false,
  largeText: false,
  colorblindMode: false,
  autoReadVenue: false,
};

function loadInitialSettings(): AppSettings {
  if (typeof window === 'undefined') {
    return DEFAULT_SETTINGS;
  }
  try {
    const raw =
      window.localStorage.getItem(SETTINGS_STORAGE_KEY) ??
      window.localStorage.getItem('eriste_settings_v1');
    if (!raw) {
      return DEFAULT_SETTINGS;
    }
    const parsed = JSON.parse(raw) as Partial<AppSettings>;
    return {
      darkMode: Boolean(parsed.darkMode),
      highContrast: Boolean(parsed.highContrast),
      largeText: Boolean(parsed.largeText),
      colorblindMode: Boolean(parsed.colorblindMode),
      autoReadVenue: Boolean(parsed.autoReadVenue),
    };
  } catch {
    return DEFAULT_SETTINGS;
  }
}

export function useSettings() {
  const [settings, setSettings] = useState<AppSettings>(loadInitialSettings);

  useEffect(() => {
    if (typeof document === 'undefined') {
      return;
    }
    const root = document.documentElement;
    root.classList.toggle('dark', settings.darkMode);
    root.classList.toggle('eriste-high-contrast', settings.highContrast);
    root.classList.toggle('eriste-large-text', settings.largeText);
  }, [settings.darkMode, settings.highContrast, settings.largeText]);

  const updateSetting = useCallback(
    <K extends keyof AppSettings>(key: K, value: AppSettings[K]) => {
      setSettings((prev) => {
        const next = { ...prev, [key]: value };
        try {
          window.localStorage.setItem(
            SETTINGS_STORAGE_KEY,
            JSON.stringify(next),
          );
        } catch {
          // Gizli mod veya depolama kısıtı
        }
        return next;
      });
    },
    [],
  );

  const resetSettings = useCallback(() => {
    setSettings(DEFAULT_SETTINGS);
    try {
      window.localStorage.removeItem(SETTINGS_STORAGE_KEY);
    } catch {
      // Sessizce devam et
    }
  }, []);

  return {
    settings,
    updateSetting,
    resetSettings,
  };
}
