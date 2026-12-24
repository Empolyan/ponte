import { useEffect, useRef, useState, type ReactNode } from 'react';
import { applyTheme } from '../../design/theme.ts';
import type { StorageAdapter } from '../../storage/storageAdapter.ts';
import {
  PreferencesContext,
  readPreferences,
  savePreferences,
  watchPreferences,
  type Preferences,
} from './preferences.ts';

interface PreferencesProviderProps {
  initial: Preferences;
  storage: StorageAdapter;
  children: ReactNode;
}

export function PreferencesProvider({ initial, storage, children }: PreferencesProviderProps) {
  const [preferences, setPreferences] = useState(initial);
  /** A última escolha não ficou guardada: o que lá está é mais antigo do que o ecrã. */
  const isUnsaved = useRef(false);

  // O que se muda noutro separador vale logo aqui, sobretudo o acordo para falar.
  useEffect(() => {
    let isActive = true;
    const sync = async () => {
      if (isUnsaved.current) return;
      try {
        const stored = await readPreferences(storage);
        if (!isActive) return;
        setPreferences(stored);
        applyTheme(stored.theme);
      } catch {
        // Sem armazenamento, fica o que está no ecrã.
      }
    };
    const onVisible = () => {
      if (document.visibilityState === 'visible') void sync();
    };
    const stop = watchPreferences(storage, () => void sync());
    document.addEventListener('visibilitychange', onVisible);
    return () => {
      isActive = false;
      stop();
      document.removeEventListener('visibilitychange', onVisible);
    };
  }, [storage]);

  const update = (change: Partial<Preferences>) => {
    setPreferences((current) => ({ ...current, ...change }));
    if (change.theme) applyTheme(change.theme);
    void savePreferences(storage, change).then((isSaved) => {
      isUnsaved.current = !isSaved;
    });
  };
  return <PreferencesContext value={{ preferences, update }}>{children}</PreferencesContext>;
}
