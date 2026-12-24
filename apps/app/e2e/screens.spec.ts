import AxeBuilder from '@axe-core/playwright';
import { expect, test, type Page } from '@playwright/test';

const screens = [
  './',
  './review',
  './grammar',
  './grammar/demo.g.un-o',
  './words',
  './words/demo.v.casa',
  './progress',
  './settings',
  './about',
  './design',
  './lesson',
  './nada',
];

const heading = (page: Page, name?: string) =>
  page.getByRole('heading', { level: 1, ...(name && { name }) });

async function expectNoViolations(page: Page) {
  // As animações de entrada mudam a opacidade: o contraste mede-se no fim.
  await page.evaluate(() =>
    Promise.all(document.getAnimations().map((animation) => animation.finished)),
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

  test(`lição completa sem falhas em tema ${colorScheme}`, async ({ page }) => {
    test.slow();
    await page.emulateMedia({ colorScheme });
    await page.goto('./');
    await page.getByRole('link', { name: 'Continuar' }).click();
    await expect(heading(page, 'Escolhe o artigo certo.')).toBeFocused();
    await expect(page).toHaveTitle('Lição · Ponte');

    await page.getByRole('radio', { name: 'o', exact: true }).press('Space');
    await page.getByRole('button', { name: 'Verificar' }).click();
    await expect(page.getByText('Ainda não.')).toBeVisible();
    await expectNoViolations(page);

    await page.getByRole('link', { name: 'Fechar a lição' }).click();
    await expect(page.getByRole('alertdialog')).toBeVisible();
    await expectNoViolations(page);
    await page.keyboard.press('Escape');
    await expect(page.getByRole('alertdialog')).toBeHidden();
    // O «Voltar» do telemóvel faz a mesma pergunta.
    await page.goBack();
    await page.getByRole('button', { name: 'Continuar a lição' }).click();

    await page.getByRole('button', { name: 'Continuar', exact: true }).click();
    await expect(heading(page, 'Escreve em romeno.')).toBeFocused();
    await page.getByRole('textbox').pressSequentially('Am un frate si o sor');
    await page.getByRole('button', { name: 'ă' }).click();
    await page.keyboard.press('Enter');
    await expect(page.getByText('Quase certo.')).toBeVisible();
    await expectNoViolations(page);

    await page.getByRole('button', { name: 'Continuar', exact: true }).click();
    await expect(page.getByText('0 de 2 certas')).toBeVisible();
    await expectNoViolations(page);
    await page.getByRole('link', { name: 'Voltar ao início' }).click();
    await expect(page.getByRole('link', { name: 'Continuar' })).toBeVisible();
    await expect(page).toHaveTitle('Início · Ponte');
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
      await page.goto('./lesson');
      await page.getByRole('radio', { name: 'o', exact: true }).press('Space');
      await page.getByRole('button', { name: 'Verificar' }).click();
      await check('resposta errada');
      await page.getByRole('button', { name: 'Continuar', exact: true }).click();
      await page.getByRole('textbox').fill('Am un frate si o sora');
      await page.getByRole('button', { name: 'Verificar' }).click();
      await check('quase certo');
      await page.getByRole('button', { name: 'Continuar', exact: true }).click();
      await check('resumo');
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
  await page.goto('./words');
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
  await page.setViewportSize({ width: 360, height: 640 });
  await page.goto('./lesson');
  await page.getByRole('radio', { name: 'o', exact: true }).press('Space');
  await page.getByRole('button', { name: 'Verificar' }).click();
  const next = page.getByRole('button', { name: 'Continuar', exact: true });
  await expect(next).toBeInViewport({ ratio: 1 });
  // Espera pelo fim da entrada e pela resposta sobre a voz do dispositivo.
  await page.waitForTimeout(500);
  const before = await next.boundingBox();
  await page.waitForTimeout(2500);
  const after = await next.boundingBox();
  expect(Math.abs((after?.y ?? 0) - (before?.y ?? 0))).toBeLessThan(1);
  // A explicação não fica tapada pelo botão.
  const reason = await page.getByText('é masculino, por isso leva').boundingBox();
  expect((reason?.y ?? 0) + (reason?.height ?? 0)).toBeLessThanOrEqual(before?.y ?? 0);
});
