import { createBackup } from '@ponte/core';
import { expect, test, type Page } from '@playwright/test';
import { entriesOf, lessonAt, NOW, seed, threeWeeks } from './study.ts';
import { fakeVoice } from './unit.ts';

// O que se faz só com o teclado: quando um botão desaparece ou espera, o foco não volta ao princípio da
// página. Só se vê num browser a sério.
test.describe.configure({ mode: 'parallel' });
test.skip(({ isMobile }) => isMobile, 'O teclado é igual nos dois tamanhos.');

const progress = threeWeeks();
const button = (page: Page, name: string) => page.getByRole('button', { name, exact: true });
const press = async (page: Page, name: string, key = 'Enter') => {
  await button(page, name).focus();
  await page.keyboard.press(key);
};

for (const [name, close] of [
  ['Escape', (page: Page) => page.keyboard.press('Escape')],
  ['«Cancelar»', (page: Page) => press(page, 'Cancelar')],
  ['«Juntar»', (page: Page) => press(page, 'Juntar')],
] as const) {
  test(`fechar a pergunta da importação com ${name} devolve o foco a «Importar»`, async ({
    page,
  }) => {
    await seed(page, entriesOf(progress));
    await page.goto('./settings');
    await expect(button(page, 'Importar')).toBeVisible();
    const [chooser] = await Promise.all([
      page.waitForEvent('filechooser'),
      press(page, 'Importar'),
    ]);
    const buffer = Buffer.from(createBackup({ progress, preferences: {}, now: NOW }));
    await chooser.setFiles({ name: 'ponte-progresso.json', mimeType: 'application/json', buffer });
    await expect(button(page, 'Juntar')).toBeFocused();
    await close(page);
    await expect(page.getByRole('alertdialog')).toHaveCount(0);
    await expect(button(page, 'Importar')).toBeFocused();
  });
}

for (const name of ['Agora não', 'Guardar uma cópia']) {
  test(`depois de «${name}», o foco fica ao lado do lembrete`, async ({ page }) => {
    await seed(page, entriesOf(progress, { backup: undefined }));
    await page.goto('./');
    await expect(button(page, name)).toBeVisible();
    await press(page, name);
    await expect(button(page, name)).toHaveCount(0);
    await expect(page.getByText(/^Hoje: /)).toBeFocused();
    // A seguir vem a primeira unidade do percurso.
    await page.keyboard.press('Tab');
    await expect(page.locator('summary').first()).toBeFocused();
  });
}

test('falar, do acordo à resposta', async ({ page }) => {
  await fakeVoice(page);
  const { path, entries } = lessonAt('speaking');
  await seed(page, entries);
  await page.goto(path);
  await expect(button(page, 'Aceito e quero falar')).toBeVisible();
  await press(page, 'Aceito e quero falar');
  await expect(button(page, 'Falar')).toBeFocused();
  await page.keyboard.press('Enter');
  await expect(page.getByText('O que se percebeu:')).toBeVisible();
  await expect(button(page, 'Tentar outra vez')).toBeFocused();
  await page.keyboard.press('Tab');
  await expect(button(page, 'Verificar')).toBeFocused();
  await page.keyboard.press('Enter');
  await expect(button(page, 'Continuar')).toBeFocused();
});

test('juntar pares só com Tab e Enter, sem voltar para trás', async ({ page }) => {
  const { path, exercise, entries } = lessonAt('matchPairs');
  const { pairs } = exercise;
  await seed(page, entries);
  await page.goto(path);
  const [targets, sources] = ['romeno', 'português'].map((name) =>
    page.getByRole('list', { name }),
  );
  if (!targets || !sources) throw new Error('Missing columns');
  await targets.getByRole('button').first().focus();
  for (let left = pairs.length; left > 0; left--) {
    const word = await page.evaluate(() => document.activeElement?.textContent.trim());
    const pair = pairs.find(({ target }) => target === word);
    if (!pair) throw new Error(`Not a word: ${word ?? ''}`);
    const source = sources.getByRole('button', { name: pair.source, exact: true });
    await page.keyboard.press('Enter');
    // Pelo caminho está só o que falta ligar, nas duas colunas.
    for (let tabs = 1; tabs < 2 * left; tabs++) {
      if (await source.evaluate((element) => element === document.activeElement)) break;
      await page.keyboard.press('Tab');
    }
    await expect(source).toBeFocused();
    await page.keyboard.press('Enter');
  }
  await expect(page.getByText('Certo.', { exact: true })).toBeVisible();
  await expect(button(page, 'Continuar')).toBeFocused();
});
