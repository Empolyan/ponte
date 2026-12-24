import AxeBuilder from '@axe-core/playwright';
import { expect, test, type Page } from '@playwright/test';
import { fakeVoice, sequence, walkLesson, type Outcome } from './unit.ts';

// Cada teste faz a unidade quase toda: em paralelo demora uma fração do tempo.
test.describe.configure({ mode: 'parallel' });

const heading = (page: Page, name?: string | RegExp) =>
  page.getByRole('heading', { level: 1, ...(name && { name }) });
const [first] = sequence;
if (!first) throw new Error('Unit without lessons');
const outcomes: readonly Outcome[] = ['right', 'almost', 'wrong'];
const mixed = (index: number) => outcomes[index % outcomes.length] ?? 'right';

async function expectNoViolations(page: Page, name: string) {
  await page.evaluate(() =>
    Promise.allSettled(document.getAnimations().map((animation) => animation.finished)),
  );
  const { violations } = await new AxeBuilder({ page }).analyze();
  expect(violations, name).toEqual([]);
}

for (const colorScheme of ['light', 'dark'] as const) {
  test(`unidade completa, sem falhas de acessibilidade, em tema ${colorScheme}`, async ({
    page,
  }) => {
    test.setTimeout(300_000);
    await fakeVoice(page);
    await page.emulateMedia({ colorScheme });
    await page.goto('./');
    // Cada tipo de passo em cada resultado: chega uma vez.
    const checked = new Set<string>();
    const onScreen = async (name: string) => {
      const kind = name.slice(name.indexOf(' '));
      if (checked.has(kind)) return;
      checked.add(kind);
      await expectNoViolations(page, name);
    };

    for (const lesson of sequence) {
      const isTest = lesson === sequence.at(-1);
      // Entra sempre pela ação principal do Início.
      await page.getByRole('link', { name: /^(Começar|Continuar)$/ }).click();
      await expect(page).toHaveURL(new RegExp(`${lesson.id}$`));
      await walkLesson(page, lesson, { outcome: isTest ? () => 'right' : mixed, onScreen });
      await expect(
        heading(page, isTest ? 'Passaste no teste' : /^(Lição|Revisão) terminada$/),
      ).toBeFocused();
      await expect(page.getByText('ficou guardado neste dispositivo')).toBeVisible();
      await expectNoViolations(page, `${lesson.id} resumo`);
      await page.getByRole('link', { name: 'Voltar ao início' }).click();
      await expect(page).toHaveURL(/ponte\/$/);
    }
    // «Voltar» não abre outra tentativa.
    await page.goBack();
    await expect(page).toHaveURL(/ponte\/$/);

    await expect(page.getByText('Chegaste ao fim da unidade 1.')).toBeVisible();
    await expect(page.getByText('6 de 6')).toBeVisible();
    for (const path of ['./', './review', './words', './grammar', './progress']) {
      await page.goto(path);
      await expect(heading(page)).toBeVisible();
      await expectNoViolations(page, path);
    }
    await expect(page.getByText('Lições feitas').locator('..')).toContainText('4');
  });
}

test('fechar a meio, recarregar e retomar no mesmo sítio', async ({ page }) => {
  await fakeVoice(page);
  await page.goto('./');
  await page.getByRole('link', { name: 'Começar' }).click();
  await walkLesson(page, first, { until: 3 });
  await page.reload();
  await expect(page.getByText('Continuas onde ficaste.')).toBeVisible();
  await expect(page.getByRole('progressbar')).toHaveAttribute('aria-valuetext', /^3 de/);

  await page.getByRole('link', { name: 'Fechar a lição' }).click();
  await expect(page.getByText('A meio')).toBeVisible();
  await page.getByRole('link', { name: 'Retomar' }).click();
  await walkLesson(page, first, { from: 3 });
  await expect(heading(page, 'Lição terminada')).toBeVisible();
  await page.goto('./words');
  await expect(page.getByRole('main').getByRole('listitem').first()).toBeVisible();
});

test('sem internet, faz-se uma lição inteira e fica guardada', async ({ page, context }) => {
  await fakeVoice(page);
  await page.goto('./about');
  await expect(page.getByText('já funciona sem internet')).toBeVisible();
  await context.setOffline(true);
  await page.goto('./');
  await page.getByRole('link', { name: 'Começar' }).click();
  // Falar precisa de internet: esse passo salta-se sozinho.
  const steps = first.steps.filter(({ id }) => id !== first.steps.at(-1)?.id);
  await expect(heading(page)).toBeVisible();
  await walkLesson(page, first, { until: steps.length });
  await expect(heading(page, 'Lição terminada')).toBeVisible();
  await page.reload();
  await page.goto('./');
  await expect(page.getByText('1 de 6')).toBeVisible();
});

test('a mesma lição em dois separadores não perde nada', async ({ page, context }) => {
  const other = await context.newPage();
  for (const tab of [page, other]) {
    await fakeVoice(tab);
    await tab.goto(`./lesson/${first.id}`);
    await expect(heading(tab)).toBeVisible();
  }
  await walkLesson(page, first, { until: 2 });
  // O outro separador ainda está no princípio: ao continuar, segue o que já foi feito.
  await other.getByRole('button', { name: 'Continuar', exact: true }).click();
  await expect(other.getByText(/noutro separador/)).toBeVisible();
  await expect(other.getByRole('progressbar')).toHaveAttribute('aria-valuetext', /^2 de/);
});

test('sem voz romena, os exercícios de ouvir explicam e saltam-se', async ({ page }) => {
  await page.addInitScript(() => {
    Object.defineProperty(window, 'speechSynthesis', {
      value: Object.assign(new EventTarget(), { getVoices: () => [], cancel: () => undefined }),
    });
  });
  const lesson = sequence[1];
  const index = lesson?.steps.findIndex(({ id }) => id.endsWith('.s15')) ?? -1;
  if (!lesson || index < 0) throw new Error('Missing dictation');
  await page.goto(`./lesson/${lesson.id}`);
  await walkLesson(page, lesson, { until: index });
  await expect(page.getByText('Este exercício precisa de som')).toBeVisible();
  await expectNoViolations(page, 'sem voz');
  await page.getByRole('button', { name: /Saltar todos/ }).click();
  await expect(heading(page, 'Lição terminada')).toBeVisible();
});

test('com pouco espaço guardado, avisa e deixa estudar', async ({ page }) => {
  await page.addInitScript(() => {
    IDBObjectStore.prototype.put = () => {
      throw new DOMException('full', 'QuotaExceededError');
    };
  });
  await page.goto(`./lesson/${first.id}`);
  await walkLesson(page, first, { until: 1 });
  await expect(page.getByText('Não é possível guardar o progresso')).toBeVisible();
  await page.getByRole('button', { name: 'Percebi' }).click();
  await walkLesson(page, first, { from: 1, until: 3 });
  await expect(page.getByText('Não é possível guardar o progresso')).toHaveCount(0);
});

const sizes = [
  ...[320, 390, 768, 1280].map((width) => ({ width, height: 700 })),
  // Telemóvel com o teclado aberto.
  { width: 360, height: 400 },
];
for (const { width, height } of sizes) {
  for (const fontSize of ['100%', '200%']) {
    test(`lições: nada cortado a ${width} × ${height} com letra a ${fontSize}`, async ({ page }, {
      project,
    }) => {
      test.skip(project.name === 'desktop', 'O tamanho do ecrã já vem do próprio teste.');
      test.setTimeout(300_000);
      await fakeVoice(page);
      await page.addInitScript((size) => {
        addEventListener('DOMContentLoaded', () => {
          document.documentElement.style.fontSize = size;
        });
      }, fontSize);
      await page.setViewportSize({ width, height });
      const onScreen = async (name: string) => {
        const problems = await page.evaluate(() => {
          const { clientWidth } = document.documentElement;
          const found: string[] = [];
          for (const element of document.querySelectorAll<HTMLElement>('body *')) {
            if (element.closest('.sr-only, svg, table')) continue;
            const { left, right, width: size, height: tall } = element.getBoundingClientRect();
            if (size === 0 || tall === 0) continue;
            const label = `${element.tagName} ${element.textContent.slice(0, 30)}`;
            if (right > clientWidth + 1 || left < -1) found.push(`fora do ecrã: ${label}`);
            if (element.scrollWidth > element.clientWidth + 1 && element.matches('button, label')) {
              found.push(`texto cortado: ${label}`);
            }
            const isTarget = element.matches('a, button, label:has(input)');
            if (isTarget && (tall < 43.5 || size < 43.5)) found.push(`alvo pequeno: ${label}`);
          }
          return found;
        });
        expect(problems, name).toEqual([]);
      };
      for (const lesson of sequence) {
        await page.goto(`./lesson/${lesson.id}`);
        await walkLesson(page, lesson, { outcome: mixed, onScreen });
        await expect(page.getByText(/à primeira/)).toBeVisible();
        await onScreen(`${lesson.id} resumo`);
      }
    });
  }
}
