import { createContext, use } from 'react';
import { z } from 'zod';
import { THEMES } from '../../design/theme.ts';
import type { StorageAdapter } from '../../storage/storageAdapter.ts';

export const DAILY_GOALS = [5, 10, 15, 20] as const;
export const AUDIO_SPEEDS = ['slow', 'normal', 'fast'] as const;
/** O reconhecimento de voz pode enviar o som para fora: só se usa com o acordo da pessoa. */
export const SPEAKING = ['ask', 'on', 'off'] as const;

const defaults = {
  theme: 'system',
  dailyGoalMinutes: 15,
  audioSpeed: 'normal',
  speaking: 'ask',
} as const;

/** Um valor estragado volta ao de origem sem perder os outros. */
const preferencesSchema = z
  .object({
    theme: z.enum(THEMES).catch(defaults.theme),
    dailyGoalMinutes: z.literal(DAILY_GOALS).catch(defaults.dailyGoalMinutes),
    audioSpeed: z.enum(AUDIO_SPEEDS).catch(defaults.audioSpeed),
    speaking: z.enum(SPEAKING).catch(defaults.speaking),
  })
  .catch(defaults);
export type Preferences = z.infer<typeof preferencesSchema>;

const KEY = 'preferences';
/** Há browsers em que o IndexedDB fica sem responder. A app não espera mais do que isto. */
const MAX_WAIT = 1000;

export async function loadPreferences(storage: StorageAdapter): Promise<Preferences> {
  const timeout = new Promise<undefined>((resolve) => {
    setTimeout(resolve, MAX_WAIT, undefined);
  });
  try {
    return preferencesSchema.parse(await Promise.race([storage.read(KEY), timeout]));
  } catch {
    return defaults;
  }
}

export async function savePreferences(storage: StorageAdapter, preferences: Preferences) {
  try {
    await storage.write(KEY, preferences);
  } catch {
    // Sem armazenamento, a escolha vale só enquanto a app estiver aberta.
  }
}

interface PreferencesValue {
  preferences: Preferences;
  update: (change: Partial<Preferences>) => void;
}
export const PreferencesContext = createContext<PreferencesValue | null>(null);

export function usePreferences(): PreferencesValue {
  const value = use(PreferencesContext);
  if (!value) throw new Error('Missing PreferencesContext');
  return value;
}
