import AxeBuilder from '@axe-core/playwright';
import { expect, test } from '@playwright/test';

for (const colorScheme of ['light', 'dark'] as const) {
  test(`acessibilidade: sem falhas em tema ${colorScheme}`, async ({ page }) => {
    await page.emulateMedia({ colorScheme });
    for (const path of ['./', './about']) {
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
