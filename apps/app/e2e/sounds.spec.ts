import { expect, test, type Page } from '@playwright/test';
import { waitForOffline } from './checks.ts';

/** Regista os sons que tocam até ao fim, sem voz nenhuma no dispositivo. */
const watchSounds = (page: Page) =>
  page.addInitScript(() => {
    const finished: { seconds: number; rate: number }[] = [];
    Object.assign(window, { finished });
    Object.defineProperty(window, 'speechSynthesis', {
      value: Object.assign(new EventTarget(), { getVoices: () => [], cancel: () => undefined }),
    });
    const play = Object.getOwnPropertyDescriptor(HTMLMediaElement.prototype, 'play')
      ?.value as () => Promise<void>;
    HTMLMediaElement.prototype.play = function (this: HTMLMediaElement) {
      if (this.src.startsWith('blob:')) {
        const note = () => finished.push({ seconds: this.currentTime, rate: this.playbackRate });
        this.addEventListener('ended', note, { once: true });
      }
      return play.call(this);
    };
  });
/** Com vários browsers ao mesmo tempo, o arranque do som chega a demorar 8 segundos. */
const SLOW_START = { timeout: 20_000 };
const finished = (page: Page) =>
  page.evaluate(
    () => (window as unknown as { finished: { seconds: number; rate: number }[] }).finished,
  );

test('toca o som gravado, normal e devagar, sem voz no dispositivo', async ({ page }) => {
  await watchSounds(page);
  await page.goto('./words/a1-u01.v.buna');
  await page.getByRole('button', { name: 'Ouvir bună', exact: true }).click();
  await expect.poll(() => finished(page), SLOW_START).toHaveLength(1);
  await page.getByRole('button', { name: 'Ouvir devagar bună', exact: true }).click();
  await expect.poll(() => finished(page), SLOW_START).toHaveLength(2);
  const [normal, slow] = await finished(page);
  expect(normal).toMatchObject({ rate: 1 });
  expect(normal?.seconds).toBeGreaterThan(0.3);
  expect(slow?.rate).toBeCloseTo(2 / 3);
});

test('os sons das unidades abertas ficam guardados e tocam sem internet', async ({
  page,
  context,
}) => {
  await watchSounds(page);
  await waitForOffline(page);
  await page.goto('./about');
  await expect(page.getByText(/Os sons das unidades .* guardados/)).toBeVisible({
    timeout: 30_000,
  });

  await context.setOffline(true);
  await page.goto('./words/a1-u01.v.buna');
  await page.getByRole('button', { name: 'Ouvir bună', exact: true }).click();
  await expect.poll(() => finished(page), SLOW_START).toHaveLength(1);
});
