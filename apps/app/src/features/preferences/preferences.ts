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

/** Ao contrário de `loadPreferences`, falha se não conseguir ler. */
export const readPreferences = async (storage: StorageAdapter): Promise<Preferences> =>
  preferencesSchema.parse(await storage.read(KEY));

export async function loadPreferences(storage: StorageAdapter): Promise<Preferences> {
  const timeout = new Promise<undefined>((resolve) => {
    setTimeout(resolve, MAX_WAIT, undefined);
  });
  try {
    const stored = await Promise.race([readPreferences(storage), timeout]);
    return stored ?? defaults;
  } catch {
    return defaults;
  }
}

/** Junta só o que mudou ao que está guardado, que outro separador pode ter alterado. */
export async function savePreferences(storage: StorageAdapter, change: Partial<Preferences>) {
  try {
    await storage.update([KEY], ({ [KEY]: stored }) => ({
      [KEY]: { ...preferencesSchema.parse(stored), ...change },
    }));
    return true;
  } catch {
    // Sem armazenamento, a escolha vale só enquanto a app estiver aberta.
    return false;
  }
}

/**
 * O que se aproveita das definições de um ficheiro. Um valor estragado ignora-se. `speaking` fica de
 * fora: é um acordo sobre a voz da pessoa, que se dá em cada dispositivo.
 */
const importedSchema = z
  .object({
    theme: z.enum(THEMES).optional().catch(undefined),
    dailyGoalMinutes: z.literal(DAILY_GOALS).optional().catch(undefined),
    audioSpeed: z.enum(AUDIO_SPEEDS).optional().catch(undefined),
  })
  .catch({});

/** Definições de um ficheiro que mudavam alguma coisa aqui. */
export function changedPreferences(current: Preferences, imported: unknown): Partial<Preferences> {
  const { theme, dailyGoalMinutes, audioSpeed } = importedSchema.parse(imported);
  return {
    ...(theme && theme !== current.theme && { theme }),
    ...(dailyGoalMinutes && dailyGoalMinutes !== current.dailyGoalMinutes && { dailyGoalMinutes }),
    ...(audioSpeed && audioSpeed !== current.audioSpeed && { audioSpeed }),
  };
}

/** Avisa quando outro separador muda as preferências. */
export const watchPreferences = (storage: StorageAdapter, listener: () => void) =>
  storage.watch(KEY, listener);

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
