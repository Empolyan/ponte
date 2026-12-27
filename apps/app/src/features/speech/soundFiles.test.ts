import { beforeEach, expect, it, vi } from 'vitest';
import { addRecordings } from './recordings.ts';
import { keepSounds, loadSound, removeUnused } from './soundFiles.ts';

const url = (name: string) => new URL(`/audio/${name}.mp3`, location.href).href;
let stored: Map<string, Response>;
let online: boolean;
const get = vi.fn((address: string) =>
  online
    ? Promise.resolve(new Response(address, { headers: { 'content-type': 'audio/mpeg' } }))
    : Promise.reject(new TypeError('offline')),
);

beforeEach(() => {
  stored = new Map();
  online = true;
  get.mockClear();
  vi.stubGlobal('fetch', get);
  vi.stubGlobal('caches', {
    open: () =>
      Promise.resolve({
        match: (key: string) => Promise.resolve(stored.get(key)?.clone()),
        put: (key: string, response: Response) => {
          stored.set(key, response);
          return Promise.resolve();
        },
        delete: (key: string) => Promise.resolve(stored.delete(key)),
        keys: () => Promise.resolve([...stored.keys()].map((key) => ({ url: key }))),
      }),
  });
  addRecordings({ bună: 'a.mp3', noapte: 'b.mp3' });
});

it('o que se ouviu uma vez ouve-se depois sem internet', async () => {
  await loadSound('a.mp3');
  online = false;
  expect(await (await loadSound('a.mp3')).text()).toBe(url('a'));
  await expect(loadSound('b.mp3')).rejects.toThrow('offline');
});

it('guarda só os que faltam e deixa os das outras unidades', async () => {
  stored.set(url('a'), new Response('a'));
  stored.set(url('outra'), new Response('outra'));
  await keepSounds();
  expect([...stored.keys()].sort()).toEqual([url('a'), url('b'), url('outra')]);
  expect(get.mock.calls).toEqual([[url('b'), expect.anything()]]);
});

it('sem internet, fica com o que já tinha', async () => {
  stored.set(url('a'), new Response('a'));
  online = false;
  await expect(keepSounds()).rejects.toThrow('offline');
  expect([...stored.keys()]).toEqual([url('a')]);
});

it('apaga só os que nenhum texto do curso usa', async () => {
  stored.set(url('a'), new Response('a'));
  stored.set(url('antigo'), new Response('antigo'));
  await removeUnused(new Set(['a.mp3', 'outra.mp3']));
  expect([...stored.keys()]).toEqual([url('a')]);
  // Se não se conseguiu ler a lista, não se apaga nada.
  await removeUnused(new Set());
  expect([...stored.keys()]).toEqual([url('a')]);
});

it('com pouco espaço, deixa-o para o progresso', async () => {
  const estimate = vi.fn(() => Promise.resolve({ quota: 60e6, usage: 20e6 }));
  vi.stubGlobal('navigator', { storage: { estimate } });
  await keepSounds();
  expect(stored.size).toBe(0);
  vi.unstubAllGlobals();
});

it('sem resposta do site, desiste ao fim de uns segundos', async () => {
  vi.useFakeTimers();
  vi.stubGlobal(
    'fetch',
    (_: string, { signal }: RequestInit) =>
      new Promise((_resolve, reject) => {
        signal?.addEventListener('abort', () => {
          reject(new Error('timeout'));
        });
      }),
  );
  const result = expect(loadSound('a.mp3')).rejects.toThrow('timeout');
  await vi.advanceTimersByTimeAsync(10_000);
  await result;
  vi.useRealTimers();
});
