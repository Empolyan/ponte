import { Capacitor } from '@capacitor/core';
import { useSyncExternalStore } from 'react';
import { recordedFiles, subscribeRecordings } from './recordings.ts';

const CACHE = 'ponte-sounds';
/** Ficheiros pedidos ao mesmo tempo: guardar os sons não pode atrasar o que se está a fazer. */
const PARALLEL = 4;
/** Primeiro abre a app; os sons guardam-se depois. */
const START_DELAY = 5000;
/** Com rede muito fraca, quem tocou no botão não pode ficar à espera: passa-se à voz do dispositivo. */
const LISTEN_LIMIT = 6000;
const KEEP_LIMIT = 30_000;
/** Espaço que fica sempre livre: o progresso da pessoa vale mais do que os sons. */
const FREE_SPACE = 50e6;

const urlOf = (file: string) =>
  new URL(`${import.meta.env.BASE_URL}audio/${file}`, location.href).href;

/** No APK os sons já vêm no dispositivo. Há browsers que não deixam guardar em modo privado. */
const openCache = async () => {
  if (Capacitor.isNativePlatform() || !('caches' in window)) return null;
  return caches.open(CACHE).catch(() => null);
};

async function request(file: string, limit: number) {
  const controller = new AbortController();
  const timer = setTimeout(() => {
    controller.abort();
  }, limit);
  try {
    const response = await fetch(urlOf(file), { signal: controller.signal });
    const copy = response.clone();
    // O corpo também conta para o tempo.
    return { response, copy, body: await response.blob() };
  } finally {
    clearTimeout(timer);
  }
}

async function download(file: string, cache: Cache | null, limit: number) {
  const { response, copy, body } = await request(file, limit);
  // Um servidor pode responder com a página da app a um ficheiro que não existe.
  if (!response.ok || !response.headers.get('content-type')?.startsWith('audio/')) {
    throw new Error(`Sound not found: ${file}`);
  }
  // Sem espaço para guardar, ouve-se na mesma.
  await cache?.put(urlOf(file), copy).catch(() => undefined);
  return body;
}

/** O som guardado no dispositivo ou, se ainda não estiver, o do site. */
export async function loadSound(file: string): Promise<Blob> {
  const cache = await openCache();
  const kept = await cache?.match(urlOf(file));
  return kept ? kept.blob() : download(file, cache, LISTEN_LIMIT);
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

async function hasRoom() {
  if (!('storage' in navigator)) return true;
  const { quota, usage } = await navigator.storage.estimate();
  return quota === undefined || usage === undefined || quota - usage > FREE_SPACE;
}

/** Guarda os sons que faltam das unidades abertas. Para à primeira falha. */
export async function keepSounds() {
  const cache = await openCache();
  if (!cache) return;
  const wanted = recordedFiles();
  const stored = new Set((await cache.keys()).map(({ url }) => url));
  const missing = [...wanted].filter((file) => !stored.has(urlOf(file)));
  const total = wanted.size;
  let kept = total - missing.length;
  setState({ kept, total });
  if (missing.length === 0 || !(await hasRoom())) return;

  const work = async () => {
    for (let file = missing.shift(); file; file = missing.shift()) {
      try {
        await download(file, cache, KEEP_LIMIT);
        // `put` pode ter falhado por falta de espaço: só conta o que lá está.
        if (!(await cache.match(urlOf(file)))) throw new Error('Storage is full');
      } catch (error) {
        missing.length = 0;
        throw error;
      }
      kept++;
      setState({ kept, total });
    }
  };
  const results = await Promise.allSettled(Array.from({ length: PARALLEL }, work));
  const failed = results.find((result) => result.status === 'rejected');
  if (failed) throw failed.reason;
}

/** Apaga os sons que uma versão nova do curso deixou de usar, em qualquer unidade. */
export async function removeUnused(used: ReadonlySet<string>) {
  const cache = await openCache();
  if (!cache || used.size === 0) return;
  const urls = new Set([...used].map(urlOf));
  const old = (await cache.keys()).filter(({ url }) => !urls.has(url));
  await Promise.all(old.map(({ url }) => cache.delete(url)));
}

/** Com a poupança de dados ligada, só se guarda o que se ouve. */
const savesData = () =>
  (navigator as { connection?: { saveData?: boolean } }).connection?.saveData === true;

/**
 * Guarda os sons de cada unidade que se abre, e volta a tentar quando há internet. `allFiles` diz os de
 * todo o curso, para se poder apagar os outros.
 */
export function keepSoundsOffline(allFiles: () => Promise<ReadonlySet<string>>) {
  if (Capacitor.isNativePlatform()) return;
  let timer: ReturnType<typeof setTimeout> | undefined;
  let running = Promise.resolve();
  let isClean = false;
  const run = async () => {
    if (!isClean) {
      isClean = true;
      await allFiles()
        .then(removeUnused)
        .catch(() => undefined);
    }
    await keepSounds();
  };
  const schedule = () => {
    clearTimeout(timer);
    if (savesData()) return;
    timer = setTimeout(() => {
      running = running.then(run).catch(() => undefined);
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
