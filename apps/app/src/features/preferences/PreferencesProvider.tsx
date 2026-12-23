import { useState, type ReactNode } from 'react';
import { applyTheme } from '../../design/theme.ts';
import type { StorageAdapter } from '../../storage/storageAdapter.ts';
import { PreferencesContext, savePreferences, type Preferences } from './preferences.ts';

interface PreferencesProviderProps {
  initial: Preferences;
  storage: StorageAdapter;
  children: ReactNode;
}

export function PreferencesProvider({ initial, storage, children }: PreferencesProviderProps) {
  const [preferences, setPreferences] = useState(initial);
  const update = (change: Partial<Preferences>) => {
    const next = { ...preferences, ...change };
    setPreferences(next);
    if (change.theme) applyTheme(change.theme);
    void savePreferences(storage, next);
  };
  return <PreferencesContext value={{ preferences, update }}>{children}</PreferencesContext>;
}
