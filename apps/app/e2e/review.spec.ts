import { expect, test, type Page } from '@playwright/test';
import { expectNothingCut, expectNoViolations } from './checks.ts';
import { sampleUrl } from './servers.ts';
import { entriesInReview, entriesOf, planToday, seed, threeWeeks, walkOf } from './study.ts';
import { fakeVoice, walkLesson, type Outcome } from './unit.ts';

test.describe.configure({ mode: 'parallel' });

const heading = (page: Page, name: string) => page.getByRole('heading', { level: 1, name });
const progress = threeWeeks(['a1-u01.test']);
const plan = planToday(progress);
const total = plan.steps.length;
const outcomes: readonly Outcome[] = ['right', 'almost', 'wrong'];
const mixed = (index: number) => outcomes[index % outcomes.length] ?? 'right';

for (const colorScheme of ['light', 'dark'] as const) {
  test(`revisão diária do princípio ao fim, em tema ${colorScheme}`, async ({ page }, {
    project,
  }) => {
    // Um tema em cada tamanho de ecrã: o contraste não depende da largura.
    test.skip((project.name === 'desktop') !== (colorScheme === 'dark'));
    // Uma sessão inteira, com a acessibilidade medida em cada tipo de ecrã.
    test.setTimeout(180_000);
    await fakeVoice(page);
    await page.emulateMedia({ colorScheme });
    await seed(page, entriesOf(progress));
    await page.goto('./');
    const toReview = page.getByText(/^\d+ palavras?.* para rever$/);
    await expect(toReview).toBeVisible();
    const count = await toReview.textContent();
    await expect(page.getByRole('link', { name: 'Repetir o teste' })).toBeVisible();
    await expectNoViolations(page, 'Início');
    await page.getByRole('navigation').getByRole('link', { name: 'Rever' }).click();
    // A mesma conta nos dois ecrãs.
    await expect(page.getByText(`${count ?? ''} hoje`)).toBeVisible();
    await expect(page.getByText(`${total} exercícios, cerca de`)).toBeVisible();
    await expectNoViolations(page, 'Rever');

    await page.getByRole('link', { name: 'Começar' }).click();
    const checked = new Set<string>();
    await walkLesson(page, walkOf(plan), {
      outcome: mixed,
      onScreen: async (name) => {
        const kind = name.slice(name.indexOf(' '));
        if (checked.has(kind)) return;
        checked.add(kind);
        await expectNoViolations(page, name);
      },
    });
    await expect(heading(page, 'Revisão terminada')).toBeFocused();
    await expect(page.getByText('ficou guardado neste dispositivo')).toBeVisible();
    await expectNoViolations(page, 'resumo');
    // Segue para a lição nova.
    await expect(page.getByRole('link', { name: 'A seguir: Unidade 4' })).toBeVisible();
    await page.getByRole('link', { name: 'Voltar ao início' }).click();
    await expect(page.getByText('Revisão de hoje feita')).toBeVisible();
    await expectNoViolations(page, 'Início, com a revisão feita');
    await page.goto('./review');
    await expect(page.getByRole('link', { name: 'Rever mais' })).toBeVisible();
    await expectNoViolations(page, 'Rever, com a revisão feita');
  });
}

test('a revisão a meio retoma no mesmo sítio depois de recarregar', async ({ page }) => {
  await fakeVoice(page);
  await seed(page, entriesOf(progress));
  await page.goto('./lesson/daily-review');
  await walkLesson(page, walkOf(plan), { until: 2 });
  await page.reload();
  await expect(page.getByText('Continuas onde ficaste.')).toBeVisible();
  await page.getByRole('link', { name: 'Fechar a revisão' }).click();
  await expect(page.getByText('Revisão a meio')).toBeVisible();
  await page.getByRole('link', { name: 'Retomar' }).click();
  await walkLesson(page, walkOf(plan), { from: 2, until: 3 });
});

test('palavras sem exercício no curso: a pista percebe-se e nada fica cortado', async ({ page }, {
  project,
}) => {
  test.skip(project.name === 'desktop', 'O tamanho do ecrã já vem do próprio teste.');
  test.slow();
  await fakeVoice(page);
  const generated = planToday(progress, { generated: true });
  // Uma revisão já começada retoma-se com o plano que tinha.
  await seed(page, entriesInReview(progress, generated, 1));
  await page.goto('./lesson/daily-review');
  await expect(heading(page, 'Escreve em romeno.')).toBeVisible();
  await expectNoViolations(page, 'pista');
  await walkLesson(page, walkOf(generated), {
    from: 1,
    until: 7,
    outcome: mixed,
    onScreen: (name) => expectNothingCut(page, name),
  });
});

// O curso de exemplo não tem sons gravados.
test.describe('sem som gravado', () => {
  test.use({ baseURL: sampleUrl });
  test('sem voz romena, a revisão deixa de fora os exercícios de ouvir', async ({ page }) => {
    await seed(page, entriesOf(progress));
    await page.goto('./review');
    await expect(page.getByRole('link', { name: 'Começar' })).toBeVisible();
    await page.getByRole('link', { name: 'Começar' }).click();
    await expect(page.getByRole('progressbar')).toHaveAttribute('aria-valuetext', /^0 de/);
    await expect(page.getByText('Este exercício precisa de som')).toHaveCount(0);
  });
});

const states: [name: string, entries: Record<string, unknown>][] = [
  ['por rever, com um teste por passar', entriesOf(progress)],
  // Com o lembrete de fazer uma cópia.
  ['a meio', { ...entriesInReview(progress, plan, 3), backup: undefined }],
  ['com tudo revisto', entriesInReview(progress, plan)],
];
for (const [name, entries] of states) {
  test(`nada cortado: ${name}`, async ({ page }, { project }) => {
    test.skip(project.name === 'desktop', 'O tamanho do ecrã já vem do próprio teste.');
    test.slow();
    await fakeVoice(page);
    await seed(page, entries);
    for (const path of ['./', './review', './progress', './words/a1-u01.v.buna']) {
      await page.goto(path);
      await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
      if (path === './' && entries.backup === undefined) {
        await expect(page.getByRole('button', { name: 'Guardar uma cópia' })).toBeVisible();
      }
      await expectNothingCut(page, `${name}: ${path}`);
    }
  });
}
