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

it('diz se chegou ao fim ou se foi parado', async () => {
  const first = await start();
  first.element?.onended?.(new Event('ended'));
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
