import { readFileSync } from 'node:fs';
import { createBackup } from '@ponte/core';
import { expect, test, type Page } from '@playwright/test';
import { expectNothingCut, expectNoViolations, waitForOffline } from './checks.ts';
import { entriesOf, lessonsDone, NOW, seed, threeWeeks } from './study.ts';

test.describe.configure({ mode: 'parallel' });

const progress = threeWeeks();
const preferences = { theme: 'dark', dailyGoalMinutes: 5, audioSpeed: 'slow', speaking: 'off' };
const copy = createBackup({ progress, preferences, now: NOW });

/** Escolhe um ficheiro através do botão, como a pessoa o faz. */
async function choose(page: Page, content: string | Buffer) {
  const [chooser] = await Promise.all([
    page.waitForEvent('filechooser'),
    page.getByRole('button', { name: 'Importar' }).click(),
  ]);
  const buffer = Buffer.from(content);
  await chooser.setFiles({ name: 'ponte-progresso.json', mimeType: 'application/json', buffer });
}

for (const colorScheme of ['light', 'dark'] as const) {
  test(`exportar aqui e juntar noutro dispositivo, em tema ${colorScheme}`, async ({
    page,
    browser,
  }, testInfo) => {
    const { name, use } = testInfo.project;
    test.skip((name === 'desktop') !== (colorScheme === 'dark'));
    test.slow();
    await page.emulateMedia({ colorScheme });
    await seed(page, entriesOf(progress));
    await page.goto('./settings');
    const [download] = await Promise.all([
      page.waitForEvent('download'),
      page.getByRole('button', { name: 'Exportar' }).click(),
    ]);
    expect(download.suggestedFilename()).toBe('ponte-progresso-2026-03-23.json');
    await expect(page.getByText('Cópia criada')).toBeVisible();
    await expectNoViolations(page, 'exportado');
    const file = testInfo.outputPath('copia.json');
    await download.saveAs(file);

    // Outro dispositivo, onde ainda não se fez nada.
    const { baseURL = '' } = use;
    const other = await browser.newContext({ baseURL, locale: 'pt-PT', colorScheme });
    const there = await other.newPage();
    await there.goto('./settings');
    await expect(there.getByText('Ainda não há progresso neste dispositivo')).toBeVisible();
    await choose(there, readFileSync(file));
    const dialog = there.getByRole('alertdialog', { name: 'Juntar este progresso?' });
    await expect(dialog.getByText('as respostas dos dois ficam guardadas')).toBeVisible();
    await expect(dialog.getByText('22 de março')).toBeVisible();
    await expectNoViolations(there, 'confirmar');
    await there.getByRole('button', { name: 'Juntar', exact: true }).click();
    await expect(there.getByText('Progresso juntado')).toBeVisible();
    await expect(there.getByText(`Tens ${lessonsDone} lições feitas`)).toBeVisible();
    await expectNoViolations(there, 'junto');
    // Continua lá depois de fechar.
    await there.goto('./');
    await expect(there.getByText('Unidade 4')).toBeVisible();
    await other.close();
  });
}

test('cada ficheiro que não serve tem a sua explicação, e nada fica cortado', async ({ page }, {
  project,
}) => {
  test.skip(project.name === 'desktop', 'O tamanho do ecrã já vem do próprio teste.');
  test.slow();
  await seed(page, entriesOf(progress));
  await page.goto('./settings');
  await expectNothingCut(page, 'definições');
  for (const [name, content, message] of [
    ['cortado', copy.slice(0, 3000), 'Esta cópia está incompleta ou estragada'],
    ['de outra app', '{"a":1}', 'Este ficheiro não é uma cópia do Ponte'],
    ['mais recente', copy.replace('"version":1', '"version":9'), 'versão mais recente da app'],
    ['de outro curso', copy.replaceAll('ro-pt-pt', 'it-pt-pt'), 'Esta cópia é de outro curso'],
    ['enorme', Buffer.alloc(21 * 1024 * 1024, 32), 'Este ficheiro é demasiado grande'],
  ] as const) {
    await choose(page, content);
    await expect(page.getByText(message)).toBeVisible();
    await expectNoViolations(page, name);
    await expectNothingCut(page, name);
  }

  await choose(page, copy);
  const dialog = page.getByRole('alertdialog');
  await expect(dialog.getByRole('checkbox')).not.toBeChecked();
  await expectNothingCut(page, 'confirmar');
  await dialog.getByText('Usar também as definições do ficheiro').click();
  await page.getByRole('button', { name: 'Juntar', exact: true }).click();
  await expect(page.getByText('Já tinhas tudo o que está neste ficheiro')).toBeVisible();
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark');
  await expect(page.getByRole('radio', { name: '5', exact: true })).toBeChecked();
});

test('exportar e importar funcionam sem internet', async ({ page, context }) => {
  await waitForOffline(page);
  await context.setOffline(true);
  await page.goto('./settings');
  await choose(page, copy);
  await page.getByRole('button', { name: 'Juntar', exact: true }).click();
  await expect(page.getByText('Progresso juntado')).toBeVisible();
  const [download] = await Promise.all([
    page.waitForEvent('download'),
    page.getByRole('button', { name: 'Exportar' }).click(),
  ]);
  expect(download.suggestedFilename()).toMatch(/^ponte-progresso-\d{4}-\d{2}-\d{2}\.json$/);
});
