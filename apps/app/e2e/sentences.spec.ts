import { expect, test, type Locator } from '@playwright/test';
import { expectNothingCut, expectNoViolations } from './checks.ts';
import { lessonAt, longestSentences, seed } from './study.ts';
import { fakeVoice } from './unit.ts';

test.describe.configure({ mode: 'parallel' });
test.skip(({ isMobile }) => !isMobile, 'O tamanho do ecrã já vem do próprio teste.');

/** Palavras coladas à lacuna, antes e depois dela, e o próprio campo. */
const around = (field: Locator) =>
  field.evaluate((input) => {
    const sentence = input.closest('p');
    const gap = input.parentElement?.parentElement;
    if (!sentence || !gap) throw new Error('Missing sentence');
    const walker = document.createTreeWalker(sentence, NodeFilter.SHOW_TEXT);
    const boxes = [input.getBoundingClientRect()];
    const before: DOMRect[] = [];
    const after: DOMRect[] = [];
    while (walker.nextNode()) {
      const node = walker.currentNode as Text;
      if (!node.data.trim() || node.parentElement?.closest('label, textarea, [aria-hidden]'))
        continue;
      if (gap.contains(node)) continue;
      const isBefore = gap.compareDocumentPosition(node) & Node.DOCUMENT_POSITION_PRECEDING;
      const words = [...node.data.matchAll(/\S+/g)];
      const word = isBefore ? words.at(-1) : words[0];
      if (!word) continue;
      const range = document.createRange();
      range.setStart(node, word.index);
      range.setEnd(node, word.index + word[0].length);
      (isBefore ? before : after).push(range.getBoundingClientRect());
    }
    for (const box of [before.at(-1), after[0]]) if (box) boxes.push(box);
    return {
      top: Math.min(...boxes.map(({ top }) => top)),
      bottom: Math.max(...boxes.map(({ bottom }) => bottom)),
    };
  });

for (const { path, id, entries } of longestSentences) {
  test(`${id}: a frase e o campo veem-se juntos num telemóvel`, async ({ page }) => {
    await page.setViewportSize({ width: 360, height: 640 });
    await seed(page, entries);
    await page.goto(path);
    const fields = page.getByRole('textbox');
    await expect(fields.first()).toBeInViewport({ ratio: 1 });
    const sentence = page.locator('p[lang="ro"]').filter({ has: fields });
    await expect(sentence).toBeInViewport({ ratio: 1 });
    await expectNoViolations(page, id);

    // Com o teclado aberto.
    await page.setViewportSize({ width: 360, height: 400 });
    const keys = page.getByRole('toolbar');
    for (const field of await fields.all()) {
      await field.click();
      for (const text of ['x', 'x'.repeat(24)]) {
        await field.fill(text);
        await expect(field).toBeInViewport({ ratio: 1 });
        const [shown, bar] = [await around(field), await keys.boundingBox()];
        expect(shown.top, text).toBeGreaterThanOrEqual((bar?.y ?? 0) + (bar?.height ?? 0));
        expect(shown.bottom, text).toBeLessThanOrEqual(400);
      }
    }
    await expectNothingCut(page, id);
  });
}

test('o que se escreve numa lacuna vê-se todo, por mais comprido que seja', async ({ page }) => {
  const [sentence] = longestSentences;
  if (!sentence) throw new Error('Missing sentence');
  await seed(page, sentence.entries);
  await page.goto(sentence.path);
  const field = page.getByRole('textbox').first();
  for (const width of [320, 360, 390, 1280]) {
    await page.setViewportSize({ width, height: 640 });
    for (const text of ['coborâți la universitate', 'x'.repeat(60), 'două cuvinte '.repeat(4)]) {
      await field.fill(text);
      const hidden = await field.evaluate((element) => [
        element.scrollWidth - element.clientWidth,
        element.scrollHeight - element.clientHeight,
      ]);
      expect(Math.max(...hidden), `${width}: ${text}`).toBeLessThanOrEqual(0);
    }
  }
});

test('a lacuna em uso nota-se mesmo vazia', async ({ page }) => {
  const [sentence] = longestSentences;
  if (!sentence) throw new Error('Missing sentence');
  await seed(page, sentence.entries);
  await page.goto(sentence.path);
  const field = page.getByRole('textbox').first();
  const background = () =>
    field.evaluate(
      ({ parentElement }) => parentElement && getComputedStyle(parentElement).backgroundColor,
    );
  const before = await background();
  await field.click();
  expect(await background()).not.toBe(before);
  await expectNoViolations(page, 'lacuna em uso');
});

test('a palavra que falhou fica em destaque na resposta certa', async ({ page }) => {
  const { path, exercise, entries } = lessonAt('dictation');
  const words = exercise.phrase.target.split(' ');
  await page.setViewportSize({ width: 360, height: 640 });
  // Sem voz, o ditado não se pode fazer.
  await fakeVoice(page);
  await seed(page, entries);
  await page.goto(path);
  await page.getByRole('textbox').fill([...words.slice(0, -1), 'xx'].join(' '));
  await page.getByRole('button', { name: 'Verificar' }).click();
  const mark = page.locator('mark');
  await expect(mark).toHaveText(words.at(-1)?.replace(/[.!?]$/, '') ?? '');
  await expect(mark).toBeInViewport({ ratio: 1 });
  for (const colorScheme of ['light', 'dark'] as const) {
    await page.emulateMedia({ colorScheme });
    await expectNoViolations(page, `destaque, ${colorScheme}`);
  }
  await expectNothingCut(page, 'destaque');
});
