import { createContext, useCallback, useContext, useState } from 'react';
import {
  DEFAULT_SETTINGS,
  loadSettings,
  resetStoredSettings,
  saveSettings,
} from '../services/settingsStorage.js';

const SettingsContext = createContext(null);

export function SettingsProvider({ children }) {
  const [settings, setSettings] = useState(() => loadSettings());

  const updateSettings = useCallback((patch) => {
    setSettings((prev) => {
      const next = { ...prev, ...patch };
      saveSettings(next);
      return next;
    });
  }, []);

  const resetSettings = useCallback(() => {
    const defaults = resetStoredSettings();
    setSettings(defaults);
    return defaults;
  }, []);

  return (
    <SettingsContext.Provider
      value={{ settings, defaultSettings: DEFAULT_SETTINGS, updateSettings, resetSettings }}
    >
      {children}
    </SettingsContext.Provider>
  );
}

export function useSettings() {
  const ctx = useContext(SettingsContext);
  if (!ctx) throw new Error('useSettings must be used inside SettingsProvider');
  return ctx;
}
