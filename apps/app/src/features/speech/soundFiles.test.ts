import { beforeEach, expect, it, vi } from 'vitest';
import { addRecordings } from './recordings.ts';
import { keepSounds, loadSound } from './soundFiles.ts';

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

it('guarda só os que faltam e apaga os que já não se usam', async () => {
  stored.set(url('a'), new Response('a'));
  stored.set(url('antigo'), new Response('antigo'));
  await keepSounds();
  expect([...stored.keys()].sort()).toEqual([url('a'), url('b')]);
  expect(get.mock.calls).toEqual([[url('b')]]);
});

it('sem internet, fica com o que já tinha', async () => {
  stored.set(url('a'), new Response('a'));
  online = false;
  await expect(keepSounds()).rejects.toThrow('offline');
  expect([...stored.keys()]).toEqual([url('a')]);
});
