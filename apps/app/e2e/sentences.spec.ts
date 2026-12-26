import { expect, test, type Locator } from '@playwright/test';
import { expectNothingCut, expectNoViolations } from './checks.ts';
import { longestSentences, seed } from './study.ts';

test.describe.configure({ mode: 'parallel' });
test.skip(({ isMobile }) => !isMobile, 'O tamanho do ecrã já vem do próprio teste.');

/** Palavras coladas à lacuna, antes e depois dela, e o próprio campo. */
const around = (field: Locator) =>
  field.evaluate((input) => {
    const sentence = input.closest('p');
    const gap = input.parentElement;
    if (!sentence || !gap) throw new Error('Missing sentence');
    const walker = document.createTreeWalker(sentence, NodeFilter.SHOW_TEXT);
    const boxes = [input.getBoundingClientRect()];
    const before: DOMRect[] = [];
    const after: DOMRect[] = [];
    while (walker.nextNode()) {
      const node = walker.currentNode as Text;
      if (!node.data.trim() || node.parentElement?.closest('label, input, [aria-hidden]')) continue;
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
