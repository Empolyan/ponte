import type { AudioMap } from '@ponte/core';

/** O ficheiro de som de cada texto das unidades já carregadas. */
const files = new Map<string, string>();
const listeners = new Set<() => void>();

export function addRecordings(sounds: AudioMap) {
  for (const [text, file] of Object.entries(sounds)) files.set(text, file);
  for (const listener of listeners) listener();
}

/** Só para os testes, que abrem a app muitas vezes na mesma página. */
export const clearRecordings = () => {
  files.clear();
};

export const recordingOf = (text: string) => files.get(text);
export const hasRecordings = () => files.size > 0;
export const recordedFiles = (): ReadonlySet<string> => new Set(files.values());

export const subscribeRecordings = (listener: () => void) => {
  listeners.add(listener);
  return () => listeners.delete(listener);
};
