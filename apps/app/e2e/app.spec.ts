import AxeBuilder from '@axe-core/playwright';
import { expect, test } from '@playwright/test';

for (const colorScheme of ['light', 'dark'] as const) {
  test(`acessibilidade: sem falhas em tema ${colorScheme}`, async ({ page }) => {
    await page.emulateMedia({ colorScheme });
    for (const path of ['./', './about', './design']) {
      await page.goto(path);
      await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
      const { violations } = await new AxeBuilder({ page }).analyze();
      expect(violations).toEqual([]);
    }
  });
}

test('funciona sem internet depois da primeira visita', async ({ page, context }) => {
  await page.goto('./about');
  await expect(page.getByText('já funciona sem internet')).toBeVisible();

  await context.setOffline(true);
  await page.goto('./');
  await expect(page.getByRole('heading', { level: 1 })).toContainText('Romeno');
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
