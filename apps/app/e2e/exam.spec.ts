import { expect, test, type Page } from '@playwright/test';
import { DAY, study } from '../src/test/study.ts';
import { expectNothingCut, expectNoViolations, waitForOffline } from './checks.ts';
import { examPlan, examWalk, levelUnits } from './sampleCourse.ts';
import { sampleUrl } from './servers.ts';
import { entriesOf, NOW, seed } from './study.ts';
import { fakeVoice, languages, sequenceOf, walkLesson, type Outcome } from './unit.ts';

// A app com um curso pequeno: duas unidades no A1, o exame e a primeira unidade do A2.
test.use({ baseURL: sampleUrl });
test.describe.configure({ mode: 'parallel' });

const days = levelUnits.flatMap(sequenceOf).length;
/** Tudo feito até ao último teste do A1, uma coisa por dia. */
const levelDone = study({ units: levelUnits, languages, start: NOW - days * DAY, days });
const total = examPlan.steps.length;
const outcomes: readonly Outcome[] = ['right', 'almost', 'wrong'];
const mixed = (index: number) => outcomes[index % outcomes.length] ?? 'right';

const heading = (page: Page, name: string | RegExp) =>
  page.getByRole('heading', { level: 1, name });
const link = (page: Page, name: string) => page.getByRole('link', { name, exact: true });
const partOf = (index: number) => {
  const position = examPlan.exam?.parts.findIndex(({ steps }) =>
    steps.includes(examPlan.steps[index]?.id ?? ''),
  );
  return `Parte ${(position ?? 0) + 1}:`;
};

for (const colorScheme of ['light', 'dark'] as const) {
  test(`exame do princípio ao fim, em tema ${colorScheme}`, async ({ page }, { project }) => {
    // Um tema em cada tamanho de ecrã: o contraste não depende da largura.
    test.skip((project.name === 'desktop') !== (colorScheme === 'dark'));
    test.slow();
    await fakeVoice(page);
    await page.emulateMedia({ colorScheme });
    await seed(page, entriesOf(levelDone));
    await page.goto('./');
    await expect(heading(page, 'Exame do A1')).toBeVisible();
    await expect(link(page, 'Seguir já para o A2')).toBeVisible();
    await expectNoViolations(page, 'Início, com o exame a seguir');
    await link(page, 'Fazer o exame').click();
    await expect(heading(page, 'Exame do A1')).toBeFocused();

    let screens = 0;
    await walkLesson(page, examWalk, {
      outcome: mixed,
      onScreen: async (name) => {
        await expectNoViolations(page, name);
        // A entrada; depois, cada pergunta por responder e já corrigida.
        const index = Math.floor((screens++ - 1) / 2);
        if (index >= 0) await expect(page.getByText(partOf(index), { exact: true })).toBeVisible();
      },
    });
    await expect(heading(page, /exame do A1$/)).toBeFocused();
    await expect(page.getByText('ficou guardado neste dispositivo')).toBeVisible();
    await expect(page.getByRole('heading', { name: 'Unidades a rever' })).toBeVisible();
    await expectNoViolations(page, 'resultado');

    await link(page, 'Voltar ao início').click();
    // Passar ou não, o nível seguinte está aberto e o exame fica no fim do A1.
    await expect(page.getByText('Unidade 1', { exact: true })).toBeVisible();
    await expect(page.getByRole('link', { name: /^Exame do A1 Melhor nota: / })).toBeVisible();
    await expectNoViolations(page, 'Início, com o exame feito');
    await page.goto('./progress');
    await expect(page.getByText('Exame do A1: última nota')).toBeVisible();
    await expectNoViolations(page, 'Progresso, com o exame feito');
  });
}

test('fechar o exame a meio, recarregar e retomar na mesma pergunta', async ({ page }) => {
  test.slow();
  await fakeVoice(page);
  await seed(page, entriesOf(levelDone));
  await page.goto('./lesson/a1.exam');
  const half = Math.floor(total / 2);
  await walkLesson(page, examWalk, { until: half });
  await page.reload();
  await expect(page.getByText('Continuas onde ficaste.')).toBeVisible();
  await expect(page.getByText(partOf(half), { exact: true })).toBeVisible();

  await link(page, 'Fechar o exame').click();
  await expect(page.getByText('A meio', { exact: true })).toBeVisible();
  await link(page, 'Retomar o exame').click();
  await walkLesson(page, examWalk, { from: half });
  await expect(heading(page, 'Passaste no exame do A1')).toBeVisible();
  await page.getByRole('button', { name: 'Repetir o exame' }).click();
  await expect(page.getByRole('progressbar')).toHaveAttribute('aria-valuetext', `0 de ${total}`);
});

test('sem internet, faz-se o exame e a nota fica guardada', async ({ page, context }) => {
  await fakeVoice(page);
  await seed(page, entriesOf(levelDone));
  await waitForOffline(page);
  await context.setOffline(true);
  await page.goto('./');
  await link(page, 'Fazer o exame').click();
  // Falar precisa de internet: a última parte salta-se sozinha.
  await walkLesson(page, examWalk, { until: total - 1 });
  await expect(heading(page, 'Passaste no exame do A1')).toBeVisible();
  await expect(page.getByText('Não feita')).toHaveCount(1);
  await page.goto('./progress');
  await expect(page.getByText('Exame do A1: melhor nota').locator('..')).toContainText('100');
});

test('sem voz romena, a entrada avisa e a parte de ouvir fica por fazer', async ({ page }) => {
  await page.addInitScript(() => {
    Object.defineProperty(window, 'speechSynthesis', {
      value: Object.assign(new EventTarget(), { getVoices: () => [], cancel: () => undefined }),
    });
  });
  await seed(page, entriesOf(levelDone));
  await page.goto('./lesson/a1.exam');
  await expect(page.getByText(/não tem uma voz em romeno/)).toBeVisible();
  await expectNoViolations(page, 'entrada, sem voz');
  await expectNothingCut(page, 'entrada, sem voz');
  await page.getByRole('button', { name: 'Começar o exame' }).click();
  await expect(page.getByText('Parte 2:', { exact: true })).toBeVisible();
});

test('nada cortado no exame, em todos os tamanhos', async ({ page }, { project }) => {
  test.skip(project.name === 'desktop', 'O tamanho do ecrã já vem do próprio teste.');
  test.setTimeout(300_000);
  await fakeVoice(page);
  await seed(page, entriesOf(levelDone));
  await page.goto('./');
  await expect(heading(page, 'Exame do A1')).toBeVisible();
  const onScreen = (name: string) => expectNothingCut(page, name);
  await onScreen('Início, com o exame a seguir');
  await link(page, 'Fazer o exame').click();
  await walkLesson(page, examWalk, { outcome: mixed, onScreen });
  await expect(page.getByRole('heading', { name: 'Por partes' })).toBeVisible();
  await onScreen('resultado');
  await page.goto('./');
  await expect(page.getByRole('link', { name: /^Exame do A1/ })).toBeVisible();
  await onScreen('Início, com o exame feito');
  await page.goto('./progress');
  await expect(page.getByText('Exame do A1: última nota')).toBeVisible();
  await onScreen('Progresso, com o exame feito');
});
