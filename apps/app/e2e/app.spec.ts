import { expect, test, type Page } from '@playwright/test';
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

test('só corre código da própria app e não fala com outros sites', async ({ page }) => {
  await page.goto('./');
  await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
  const { blocked, hasRun } = await page.evaluate(async () => {
    const blocked: string[] = [];
    document.addEventListener('securitypolicyviolation', ({ effectiveDirective }) => {
      blocked.push(effectiveDirective);
    });
    const inline = document.createElement('script');
    inline.textContent = 'window.hasRun = true';
    const foreign = document.createElement('script');
    foreign.src = 'https://example.com/a.js';
    document.head.append(inline, foreign);
    await fetch('https://example.com/').catch(() => undefined);
    // O browser avisa logo a seguir.
    await new Promise((resolve) => setTimeout(resolve, 200));
    return { blocked: blocked.sort(), hasRun: 'hasRun' in window };
  });
  expect(hasRun).toBe(false);
  expect(blocked).toEqual(['connect-src', 'script-src-elem', 'script-src-elem']);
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

/** Uma amostra em cada tamanho; depois, no meio de um parágrafo e no meio de um título. */
const samples = (page: Page) => page.locator('[data-testid="samples"] > *');
const typeSample = (page: Page, text: string) =>
  page.getByLabel('Experimenta uma palavra ou um título').fill(text);

test('a vírgula do ș e do ț nunca toca na linha de baixo, em nenhum tamanho', async ({ page }) => {
  await page.goto('./design');
  for (const width of [320, 360, 1280]) {
    await page.setViewportSize({ width, height: 800 });
    for (const text of ['ș[ase]', 'șaptezeci și șase de țări']) {
      await typeSample(page, text);
      const signed = await linesOf(samples(page));
      await typeSample(page, text.replaceAll('ș', 's').replaceAll('ț', 't'));
      const plain = await linesOf(samples(page));
      expect(signed).toHaveLength(9);
      for (const [index, { between, after }] of signed.entries()) {
        const where = `«${text}», amostra ${index + 1}, a ${width} px`;
        expect(between, `entre linhas: ${where}`).toBeGreaterThan(0);
        // Num parágrafo ou num título, o que vem a seguir já guarda a sua distância.
        if (index < 7) expect(after, `por baixo: ${where}`).toBeGreaterThan(0);
      }
      // Com e sem vírgula, o espaço é o mesmo: o ecrã não salta.
      expect(signed.map(({ height }) => height)).toEqual(plain.map(({ height }) => height));
    }
  }
});

test('uma terminação nunca se parte no hífen, em nenhuma largura', async ({ page }) => {
  await page.goto('./design');
  await typeSample(page, 'pluralul în -uri, -ele, -i sau -e, și numerele în -sprezece și -zeci');
  for (let width = 320; width <= 430; width += 10) {
    await page.setViewportSize({ width, height: 800 });
    const broken = await samples(page).evaluateAll((found) => {
      const range = document.createRange();
      return found.flatMap((sample, index) => {
        const walker = document.createTreeWalker(sample, NodeFilter.SHOW_TEXT);
        const endings: string[] = [];
        while (walker.nextNode()) {
          const text = walker.currentNode as Text;
          if (!text.data.startsWith('-')) continue;
          range.selectNodeContents(text);
          const lines = new Set([...range.getClientRects()].map(({ top }) => Math.round(top)));
          if (lines.size > 1) endings.push(`${text.data} na amostra ${index + 1}`);
        }
        return endings;
      });
    });
    expect(broken, `${width} px`).toEqual([]);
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
