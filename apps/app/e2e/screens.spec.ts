import AxeBuilder from '@axe-core/playwright';
import { expect, test, type Page } from '@playwright/test';
import { fakeVoice, sequence, walkLesson } from './unit.ts';

const screens = [
  './',
  './review',
  './grammar',
  './grammar/a1-u01.g.letras',
  './words',
  './words/a1-u01.v.a-fi',
  './progress',
  './settings',
  './about',
  './design',
  './lesson/a1-u01.l1',
  './nada',
];

const heading = (page: Page, name?: string) =>
  page.getByRole('heading', { level: 1, ...(name && { name }) });

async function expectNoViolations(page: Page) {
  // As animações de entrada mudam a opacidade: o contraste mede-se no fim.
  await page.evaluate(() =>
    Promise.allSettled(document.getAnimations().map((animation) => animation.finished)),
  );
  const { violations } = await new AxeBuilder({ page }).analyze();
  expect(violations).toEqual([]);
}

for (const colorScheme of ['light', 'dark'] as const) {
  test(`acessibilidade: ecrãs sem falhas em tema ${colorScheme}`, async ({ page }) => {
    test.slow();
    await page.emulateMedia({ colorScheme });
    for (const path of screens) {
      await page.goto(path);
      await expect(heading(page), path).toBeVisible();
      await expectNoViolations(page);
    }
  });
}

for (const width of [320, 390, 768, 1280]) {
  for (const fontSize of ['100%', '200%']) {
    test(`nada cortado a ${width} px com letra a ${fontSize}`, async ({ page }) => {
      test.slow();
      await page.setViewportSize({ width, height: 700 });
      const check = async (name: string) => {
        await page.addStyleTag({ content: `html { font-size: ${fontSize} }` });
        const problems = await page.evaluate(() => {
          const { clientWidth } = document.documentElement;
          const found: string[] = [];
          for (const element of document.querySelectorAll<HTMLElement>('body *')) {
            // Só para leitores de ecrã, ou tabelas que deslizam sozinhas.
            if (element.closest('.sr-only, svg, table')) continue;
            const { left, right, width: size, height } = element.getBoundingClientRect();
            if (size === 0 || height === 0) continue;
            const label = `${element.tagName} ${element.textContent.slice(0, 30)}`;
            if (right > clientWidth + 1 || left < -1) found.push(`fora do ecrã: ${label}`);
            const isTarget = element.matches('a, button, label:has(input)');
            if (isTarget && (height < 43.5 || size < 43.5)) {
              found.push(`alvo pequeno (${Math.round(size)}×${Math.round(height)}): ${label}`);
            }
          }
          return found;
        });
        expect(problems, name).toEqual([]);
      };
      for (const path of screens) {
        await page.goto(path);
        await expect(heading(page)).toBeVisible();
        await check(path);
      }
    });
  }
}

test('todos os ecrãs funcionam sem internet', async ({ page, context }) => {
  await page.goto('./about');
  await expect(page.getByText('já funciona sem internet')).toBeVisible();
  await context.setOffline(true);
  for (const path of screens) {
    await page.goto(path);
    await expect(heading(page), path).toBeVisible();
    await expect(page.getByText('Algo correu mal')).toHaveCount(0);
  }
});

test('o tema guardado aplica-se antes do primeiro desenho', async ({ page }) => {
  await page.emulateMedia({ colorScheme: 'light' });
  await page.goto('./settings');
  await page.getByText('Escuro', { exact: true }).click();
  await page.getByText('20', { exact: true }).click();
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark');

  await page.addInitScript(() => {
    new MutationObserver((_, observer) => {
      if (!document.documentElement.dataset.theme) return;
      observer.disconnect();
      performance.mark('theme');
    }).observe(document, { attributes: true, subtree: true, attributeFilter: ['data-theme'] });
  });
  for (let visit = 0; visit < 5; visit++) {
    await page.reload();
    await expect(page.getByRole('radio', { name: 'Escuro' })).toBeChecked();
    await expect(page.getByRole('radio', { name: '20' })).toBeChecked();
    const times = await page.evaluate(() => ({
      theme: performance.getEntriesByName('theme')[0]?.startTime ?? Infinity,
      paint: performance.getEntriesByName('first-paint')[0]?.startTime ?? 0,
    }));
    expect(times.theme).toBeLessThanOrEqual(times.paint);
  }
});

test('sem IndexedDB, a app abre com os valores de origem', async ({ page }) => {
  await page.addInitScript(() => {
    Object.defineProperty(window, 'indexedDB', {
      get() {
        throw new Error('blocked');
      },
    });
  });
  await page.goto('./settings');
  await expect(page.getByRole('radio', { name: 'Sistema' })).toBeChecked();
  await page.getByText('Escuro', { exact: true }).click();
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark');
});

test('a navegação não tapa o fim do conteúdo', async ({ page }) => {
  const [lesson] = sequence;
  if (!lesson) throw new Error('Unit without lessons');
  await page.goto(`./lesson/${lesson.id}`);
  await walkLesson(page, lesson, { until: 5 });
  await page.goto('./words');
  await expect(page.getByRole('searchbox')).toBeVisible();
  await page.evaluate(() => {
    window.scrollTo(0, document.body.scrollHeight);
  });
  const last = await page.getByRole('main').getByRole('listitem').last().boundingBox();
  const nav = await page.getByRole('navigation').boundingBox();
  if (!last || !nav) throw new Error('Missing elements');
  const isBelow = nav.y >= last.y + last.height;
  const isAbove = nav.y + nav.height <= last.y;
  expect(isBelow || isAbove).toBe(true);
});

test('«Continuar» fica à vista num ecrã baixo e não salta', async ({ page }) => {
  const lesson = sequence[0];
  if (!lesson) throw new Error('Unit without lessons');
  await fakeVoice(page);
  await page.setViewportSize({ width: 360, height: 640 });
  await page.goto(`./lesson/${lesson.id}`);
  // O passo seguinte às primeiras palavras é uma escolha.
  await walkLesson(page, lesson, { until: 1 });
  await page.getByRole('radio').first().press('Space');
  await page.getByRole('button', { name: 'Verificar' }).click();
  const next = page.getByRole('button', { name: 'Continuar', exact: true });
  await expect(next).toBeInViewport({ ratio: 1 });
  // O topo da lição também.
  await expect(page.getByRole('link', { name: 'Fechar a lição' })).toBeInViewport({ ratio: 1 });
  await expect(page.getByRole('progressbar')).toBeInViewport({ ratio: 1 });
  // Espera pelo fim da entrada e pela resposta sobre a voz do dispositivo.
  await page.waitForTimeout(500);
  const before = await next.boundingBox();
  await page.waitForTimeout(2500);
  const after = await next.boundingBox();
  expect(Math.abs((after?.y ?? 0) - (before?.y ?? 0))).toBeLessThan(1);
});

test('mudar uma definição num separador muda logo o outro', async ({ page, context }) => {
  const other = await context.newPage();
  for (const tab of [page, other]) await tab.goto('./settings');
  await expect(other.getByRole('radio', { name: 'Sistema' })).toBeChecked();
  await page.getByText('Escuro', { exact: true }).click();
  await expect(other.getByRole('radio', { name: 'Escuro' })).toBeChecked();
  await expect(other.locator('html')).toHaveAttribute('data-theme', 'dark');
});
