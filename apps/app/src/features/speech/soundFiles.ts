import { Capacitor } from '@capacitor/core';
import { useSyncExternalStore } from 'react';
import { recordedFiles, subscribeRecordings } from './recordings.ts';

const CACHE = 'ponte-sounds';
/** Ficheiros pedidos ao mesmo tempo: guardar os sons não pode atrasar o que se está a fazer. */
const PARALLEL = 4;
/** Primeiro abre a app; os sons guardam-se depois. */
const START_DELAY = 5000;

const urlOf = (file: string) =>
  new URL(`${import.meta.env.BASE_URL}audio/${file}`, location.href).href;

/** No APK os sons já vêm no dispositivo. Há browsers que não deixam guardar em modo privado. */
const openCache = async () => {
  if (Capacitor.isNativePlatform() || !('caches' in window)) return null;
  return caches.open(CACHE).catch(() => null);
};

async function download(file: string, cache: Cache | null) {
  const response = await fetch(urlOf(file));
  // Um servidor pode responder com a página da app a um ficheiro que não existe.
  if (!response.ok || !response.headers.get('content-type')?.startsWith('audio/')) {
    throw new Error(`Sound not found: ${file}`);
  }
  // Sem espaço para guardar, ouve-se na mesma.
  await cache?.put(urlOf(file), response.clone()).catch(() => undefined);
  return response.blob();
}

/** O som guardado no dispositivo ou, se ainda não estiver, o do site. */
export async function loadSound(file: string): Promise<Blob> {
  const cache = await openCache();
  const kept = await cache?.match(urlOf(file));
  return kept ? kept.blob() : download(file, cache);
}

export interface KeptSounds {
  /** Sons das unidades abertas que já funcionam sem internet. */
  kept: number;
  total: number;
}
let state: KeptSounds | null = null;
const listeners = new Set<() => void>();
const setState = (next: KeptSounds) => {
  state = next;
  for (const listener of listeners) listener();
};

/** Guarda os sons que faltam e apaga os que já nenhum texto usa. Para à primeira falha. */
export async function keepSounds() {
  const cache = await openCache();
  if (!cache) return;
  const wanted = recordedFiles();
  const byUrl = new Map([...wanted].map((file) => [urlOf(file), file]));
  const stored = (await cache.keys()).map(({ url }) => url);
  await Promise.all(stored.filter((url) => !byUrl.has(url)).map((url) => cache.delete(url)));
  for (const url of stored) byUrl.delete(url);

  const total = wanted.size;
  const missing = [...byUrl.values()];
  setState({ kept: total - missing.length, total });
  const work = async () => {
    for (let file = missing.shift(); file; file = missing.shift()) {
      await download(file, cache);
      // `put` pode ter falhado por falta de espaço: só conta o que lá está.
      if (!(await cache.match(urlOf(file)))) throw new Error('Storage is full');
      setState({ kept: (state?.kept ?? 0) + 1, total });
    }
  };
  await Promise.all(Array.from({ length: PARALLEL }, work));
}

/** Com a poupança de dados ligada, só se guarda o que se ouve. */
const savesData = () =>
  (navigator as { connection?: { saveData?: boolean } }).connection?.saveData === true;

/** Guarda os sons de cada unidade que se abre, e volta a tentar quando há internet. */
export function keepSoundsOffline() {
  if (Capacitor.isNativePlatform()) return;
  let timer: ReturnType<typeof setTimeout> | undefined;
  let running = Promise.resolve();
  const schedule = () => {
    clearTimeout(timer);
    if (savesData()) return;
    timer = setTimeout(() => {
      running = running.then(keepSounds).catch(() => undefined);
    }, START_DELAY);
  };
  subscribeRecordings(schedule);
  window.addEventListener('online', schedule);
}

const subscribe = (listener: () => void) => {
  listeners.add(listener);
  return () => listeners.delete(listener);
};
/** `null` enquanto não se sabe, e onde não é preciso guardar. */
export const useKeptSounds = () => useSyncExternalStore(subscribe, () => state);
