import { expect, test } from '@playwright/test';
import { linesOf, waitForOffline } from './checks.ts';

test('funciona sem internet depois da primeira visita', async ({ page, context }) => {
  await waitForOffline(page);

  await context.setOffline(true);
  await page.goto('./');
  await expect(page.getByRole('heading', { level: 1 })).toHaveAttribute('lang', 'ro');
  await page.goto('./about');
  await expect(page.getByRole('heading', { level: 1, name: 'Sobre' })).toBeVisible();
});

test('avisa quando não consegue preparar o uso sem internet', async ({ page }) => {
  await page.addInitScript(() => {
    navigator.serviceWorker.register = () => Promise.reject(new Error('blocked'));
  });
  await page.goto('./about');
  await expect(page.getByText('Não foi possível guardar a app')).toBeVisible();
});

test('o manifest permite instalar a app', async ({ page, request, baseURL }) => {
  await page.goto('./');
  const href = await page.locator('link[rel="manifest"]').getAttribute('href');
  const manifestUrl = new URL(href ?? '', baseURL);
  const manifest = (await (await request.get(manifestUrl.href)).json()) as {
    start_url: string;
    display: string;
    icons: { src: string }[];
  };
  expect(manifest).toMatchObject({ start_url: '/ponte/', display: 'standalone' });
  for (const { src } of manifest.icons) {
    expect((await request.get(new URL(src, manifestUrl).href)).headers()['content-type']).toBe(
      'image/png',
    );
  }
});

for (const width of [320, 390, 1280]) {
  for (const fontSize of ['100%', '200%']) {
    test(`textos longos cabem a ${width} px com letra a ${fontSize}`, async ({ page }) => {
      await page.setViewportSize({ width, height: 844 });
      await page.goto('./design');
      await page.addStyleTag({ content: `html { font-size: ${fontSize} }` });
      const field = page.getByLabel('Experimenta uma palavra ou um título');
      for (const text of ['[O] familie', 'Cu trenul la Brașov', 'dumneavoastră', 'MWMWMWMW']) {
        await field.fill(text);
        // Só há deslocamento lateral se alguma palavra passar a margem do ecrã.
        const overflow = await page.evaluate(() => {
          const margin = document.querySelector('main')?.getBoundingClientRect().right ?? 0;
          const range = document.createRange();
          return [...document.querySelectorAll('[data-testid="samples"] > *')].flatMap((sample) => {
            range.selectNodeContents(sample);
            const over = range.getBoundingClientRect().right - margin;
            return over > 1 ? [`${sample.className}: ${over}`] : [];
          });
        });
        expect(overflow, text).toEqual([]);
      }
      const scroll = await page.evaluate(
        () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
      );
      expect(scroll).toBeLessThanOrEqual(0);
    });
  }
}

test('a vírgula do ș e do ț nunca toca na linha de baixo, em nenhum tamanho', async ({ page }) => {
  await page.goto('./design');
  const field = page.getByLabel('Experimenta uma palavra ou um título');
  // A última amostra é para o meio de uma frase, onde a altura da linha é a do parágrafo.
  const samples = page.locator('[data-testid="samples"] > :not(:last-child)');
  for (const width of [360, 1280]) {
    await page.setViewportSize({ width, height: 800 });
    for (const text of ['ș[ase]', 'șaptezeci și șase de țări']) {
      await field.fill(text);
      const signed = await linesOf(samples);
      await field.fill(text.replaceAll('ș', 's').replaceAll('ț', 't'));
      const plain = await linesOf(samples);
      expect(signed).toHaveLength(7);
      for (const { between, after } of signed) {
        expect(between, `entre linhas de «${text}», a ${width} px`).toBeGreaterThan(0);
        expect(after, `depois de «${text}», a ${width} px`).toBeGreaterThan(0);
      }
      // Com e sem vírgula, o espaço é o mesmo: o ecrã não salta.
      expect(signed.map(({ height }) => height)).toEqual(plain.map(({ height }) => height));
    }
  }
  // Também num título em que o romeno vem no meio do português: «frați» fica por cima de «cărți».
  await page.setViewportSize({ width: 320, height: 800 });
  await page.goto('./grammar/a1-u04.g.plural');
  const title = page.getByRole('heading', { level: 1 });
  await expect(title).toBeVisible();
  const [between] = (await linesOf(title)).map((lines) => lines.between);
  expect(between).toBeGreaterThan(0);
  expect(between).toBeLessThan(1);
});

test('uma terminação nunca se parte no hífen, em nenhuma largura', async ({ page }) => {
  for (const note of ['a1-u04.g.neutro', 'a1-u04.g.plural', 'a1-u04.g.numeros-de']) {
    await page.goto(`./grammar/${note}`);
    await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
    for (let width = 320; width <= 430; width += 10) {
      await page.setViewportSize({ width, height: 800 });
      const broken = await page.evaluate(() => {
        const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
        const range = document.createRange();
        const found: string[] = [];
        while (walker.nextNode()) {
          const text = walker.currentNode as Text;
          for (const { 0: ending, index } of text.data.matchAll(/(?<!\p{L})-\p{L}+/gu)) {
            range.setStart(text, index);
            range.setEnd(text, index + ending.length);
            const lines = new Set([...range.getClientRects()].map(({ top }) => Math.round(top)));
            if (lines.size > 1) found.push(ending);
          }
        }
        return found;
      });
      expect(broken, `${note} a ${width} px`).toEqual([]);
    }
  }
});

test('o tema forçado ganha ao do sistema', async ({ page }) => {
  await page.emulateMedia({ colorScheme: 'light' });
  await page.goto('./design');
  const background = () => page.evaluate(() => getComputedStyle(document.body).backgroundColor);
  const light = await background();
  await page.getByText('Escuro', { exact: true }).click();
  await expect.poll(background).not.toBe(light);
  await page.getByText('Sistema', { exact: true }).click();
  await expect.poll(background).toBe(light);
});
