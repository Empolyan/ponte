import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { playSound, stopPlayer } from './player.ts';

vi.mock('./soundFiles.ts', () => ({ loadSound: () => Promise.resolve(new Blob()) }));

const played: HTMLMediaElement[] = [];
beforeEach(() => {
  played.length = 0;
  URL.createObjectURL = () => 'blob:som';
  URL.revokeObjectURL = () => undefined;
  vi.spyOn(HTMLMediaElement.prototype, 'play').mockImplementation(function (
    this: HTMLMediaElement,
  ) {
    played.push(this);
    return Promise.resolve();
  });
});
afterEach(() => {
  vi.restoreAllMocks();
});
/** Começa um som e espera que esteja a tocar. */
async function start() {
  const before = played.length;
  const end = playSound('a.mp3', 1);
  await vi.waitFor(() => {
    expect(played.length).toBeGreaterThan(before);
  });
  return { end, element: played.at(-1) };
}

const finish = (element: HTMLMediaElement | undefined) => {
  if (!element) throw new Error('Nothing played');
  vi.spyOn(element, 'ended', 'get').mockReturnValue(true);
  element.onended?.(new Event('ended'));
};

it('o fim do som anterior, que chega atrasado, não acaba com este', async () => {
  const { end, element } = await start();
  // Avisos do silêncio inicial: o elemento já tem o som novo, que ainda não acabou.
  element?.onended?.(new Event('ended'));
  element?.onerror?.(new Event('error'));
  const winner = await Promise.race([end, new Promise((resolve) => setTimeout(resolve, 50, null))]);
  expect(winner).toBeNull();
  finish(element);
  expect(await end).toBe('ended');
});

it('diz se chegou ao fim ou se foi parado', async () => {
  const first = await start();
  finish(first.element);
  expect(await first.end).toBe('ended');

  const second = await start();
  stopPlayer();
  expect(await second.end).toBe('stopped');
});

it('uma chamada ou outro som do telemóvel conta como parar', async () => {
  const { end, element } = await start();
  element?.onpause?.(new Event('pause'));
  expect(await end).toBe('stopped');
});
