import { expect, test, type Page } from '@playwright/test';
import { expectNothingCut, expectNoViolations, waitForOffline } from './checks.ts';
import { entriesOf, lessonAt, seed, threeWeeks } from './study.ts';
import { allUnits, fakeVoice, sequence, walkLesson } from './unit.ts';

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
  // Sem nada para rever, passa para «Rever».
  './lesson/daily-review',
  './nada',
];

const heading = (page: Page, name?: string) =>
  page.getByRole('heading', { level: 1, ...(name && { name }) });

for (const colorScheme of ['light', 'dark'] as const) {
  test(`acessibilidade: ecrãs sem falhas em tema ${colorScheme}`, async ({ page }) => {
    test.slow();
    await page.emulateMedia({ colorScheme });
    for (const path of screens) {
      await page.goto(path);
      await expect(heading(page), path).toBeVisible();
      await expectNoViolations(page, path);
    }
  });
}

test('nada cortado nos ecrãs, em todos os tamanhos', async ({ page }, { project }) => {
  test.skip(project.name === 'desktop', 'O tamanho do ecrã já vem do próprio teste.');
  test.slow();
  for (const path of screens) {
    await page.goto(path);
    await expect(heading(page)).toBeVisible();
    await expectNothingCut(page, path);
  }
});

test('todos os ecrãs funcionam sem internet', async ({ page, context }) => {
  await waitForOffline(page);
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
  // Recarregar antes de ficar guardado testava outra coisa.
  await expect
    .poll(() =>
      page.evaluate(
        () =>
          new Promise((resolve) => {
            const request = indexedDB.open('ponte');
            request.onsuccess = () => {
              const db = request.result;
              const saved = db.transaction('values').objectStore('values').get('preferences');
              saved.onsuccess = () => {
                db.close();
                resolve(JSON.stringify(saved.result));
              };
            };
          }),
      ),
    )
    .toMatch(/"dailyGoalMinutes":20/);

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

for (const reducedMotion of ['no-preference', 'reduce'] as const) {
  test(`o resultado fica à vista por cima de «Continuar», com movimento «${reducedMotion}»`, async ({
    page,
  }, { project }) => {
    test.skip(project.name === 'desktop', 'O tamanho do ecrã já vem do próprio teste.');
    const { path, entries } = lessonAt('fillBlanks');
    await page.emulateMedia({ reducedMotion });
    await page.setViewportSize({ width: 360, height: 640 });
    await seed(page, entries);
    await page.goto(path);
    // Uma resposta comprida encolhe a frase. Ao verificar, a frase volta a crescer.
    const fields = page.getByRole('textbox');
    await expect(fields.first()).toBeVisible();
    for (const field of await fields.all()) await field.fill('x'.repeat(24));
    await page.getByRole('button', { name: 'Verificar' }).click();
    const verdict = page.getByRole('status').getByText('Ainda não.', { exact: true });
    const next = page.getByRole('button', { name: 'Continuar', exact: true });
    await expect(verdict).toBeInViewport({ ratio: 1 });
    // A entrada do resultado ainda o move um pouco.
    await page.waitForTimeout(500);
    const [shown, action] = [await verdict.boundingBox(), await next.boundingBox()];
    if (!shown || !action) throw new Error('Missing elements');
    expect(shown.y + shown.height).toBeLessThanOrEqual(action.y);
  });
}

test('numa nota de gramática, o título e o princípio do resumo veem-se num ecrã baixo', async ({
  page,
}, { project }) => {
  test.skip(project.name === 'desktop', 'O tamanho do ecrã já vem do próprio teste.');
  test.slow();
  const size = () =>
    page
      .locator('article header .target-fit')
      .evaluate((word) => parseFloat(getComputedStyle(word).fontSize));
  for (const { id, title } of allUnits.flatMap(({ grammar }) => grammar)) {
    if (!title.includes('[[')) continue;
    await page.setViewportSize({ width: 360, height: 640 });
    await page.goto(`./grammar/${id}`);
    await expect(heading(page), id).toBeInViewport({ ratio: 1 });
    const summary = await page.locator('article header > p').first().boundingBox();
    const nav = await page.getByRole('navigation').boundingBox();
    // Pelo menos a primeira linha, por cima da navegação.
    expect(summary?.y, id).toBeLessThanOrEqual((nav?.y ?? 0) - 32);
    const low = await size();
    await page.setViewportSize({ width: 390, height: 844 });
    // Nos outros ecrãs, a palavra continua a ser a imagem da nota.
    expect(await size(), id).toBeGreaterThan(low);
  }
});

test('no Início, a ação principal cabe no ecrã por baixo de um título de duas linhas', async ({
  page,
}, { project }) => {
  test.skip(project.name === 'desktop', 'O tamanho do ecrã já vem do próprio teste.');
  // A seguir vem a unidade 4, «Câți ani ai?».
  await seed(page, entriesOf(threeWeeks()));
  await page.goto('./');
  const next = page.getByRole('link', { name: 'Continuar' });
  for (const [width, height] of [
    [360, 640],
    [390, 844],
    [1280, 800],
    [1366, 657],
  ] as const) {
    await page.setViewportSize({ width, height });
    await expect(next, `${width} × ${height}`).toBeInViewport({ ratio: 1 });
  }
});

test('mudar uma definição num separador muda logo o outro', async ({ page, context }) => {
  const other = await context.newPage();
  for (const tab of [page, other]) await tab.goto('./settings');
  await expect(other.getByRole('radio', { name: 'Sistema' })).toBeChecked();
  await page.getByText('Escuro', { exact: true }).click();
  await expect(other.getByRole('radio', { name: 'Escuro' })).toBeChecked();
  await expect(other.locator('html')).toHaveAttribute('data-theme', 'dark');
});
