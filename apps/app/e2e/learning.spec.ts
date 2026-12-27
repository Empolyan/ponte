import { expect, test, type Page } from '@playwright/test';
import { expectNothingCut, expectNoViolations, waitForOffline } from './checks.ts';
import { sampleUrl } from './servers.ts';
import { lessonAt, seed } from './study.ts';
import { fakeVoice, sequence, walkLesson, type Outcome } from './unit.ts';

// Cada teste faz a unidade quase toda: em paralelo demora uma fração do tempo.
test.describe.configure({ mode: 'parallel' });

const heading = (page: Page, name?: string | RegExp) =>
  page.getByRole('heading', { level: 1, ...(name && { name }) });
const [first] = sequence;
if (!first) throw new Error('Unit without lessons');
const outcomes: readonly Outcome[] = ['right', 'almost', 'wrong'];
const mixed = (index: number) => outcomes[index % outcomes.length] ?? 'right';

for (const colorScheme of ['light', 'dark'] as const) {
  test(`unidade completa, sem falhas de acessibilidade, em tema ${colorScheme}`, async ({ page }, {
    project,
  }) => {
    // Um tema em cada tamanho de ecrã: o contraste não depende da largura.
    test.skip((project.name === 'desktop') !== (colorScheme === 'dark'));
    test.setTimeout(300_000);
    // A regra de segurança da página não pode travar nada que a app use.
    const refused: string[] = [];
    page.on('console', (message) => {
      if (message.text().includes('Content Security Policy')) refused.push(message.text());
    });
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

    // Passou à unidade seguinte; esta fica feita e recolhida.
    await expect(page.getByText('Unidade 2', { exact: true })).toBeVisible();
    await expect(page.getByRole('img', { name: 'feita' }).first()).toBeVisible();
    for (const path of ['./', './review', './words', './grammar', './progress']) {
      await page.goto(path);
      await expect(heading(page)).toBeVisible();
      await expectNoViolations(page, path);
    }
    await expect(page.getByText('Lições feitas').locator('..')).toContainText('4');
    await expect(page.getByText(/^1 de \d+ unidades feitas$/)).toBeVisible();
    expect(refused).toEqual([]);
  });
}

test('fechar a meio, recarregar e retomar no mesmo sítio', async ({ page }) => {
  // Uma lição inteira: com todos os testes ao mesmo tempo, passa de meio minuto.
  test.slow();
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
  await waitForOffline(page);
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

// O curso de exemplo não tem sons gravados.
test.describe('sem som gravado', () => {
  test.use({ baseURL: sampleUrl });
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

// Um teste por lição, para correrem ao mesmo tempo. Em cada ecrã, veem-se todos os tamanhos.
for (const lesson of sequence) {
  test(`nada cortado em ${lesson.id}`, async ({ page }, { project }) => {
    test.skip(project.name === 'desktop', 'O tamanho do ecrã já vem do próprio teste.');
    test.setTimeout(300_000);
    await fakeVoice(page);
    await page.goto(`./lesson/${lesson.id}`);
    const onScreen = (name: string) => expectNothingCut(page, name);
    await walkLesson(page, lesson, { outcome: mixed, onScreen });
    await expect(page.getByText(/à primeira/)).toBeVisible();
    await onScreen(`${lesson.id} resumo`);
  });
}

for (const pointer of ['dedo', 'rato'] as const) {
  test(`um toque duplo em «Verificar» com o ${pointer} não esconde a correção`, async ({
    page,
    isMobile,
  }) => {
    test.skip(!isMobile, 'No ecrã largo, «Continuar» não aparece no sítio de «Verificar».');
    const { path, exercise, entries } = lessonAt('multipleChoice');
    await seed(page, entries);
    await page.goto(path);
    const wrong = exercise.options.find(({ correct }) => !correct);
    await page.getByRole('radio', { name: wrong?.text ?? '', exact: true }).press('Space');
    const box = await page.getByRole('button', { name: 'Verificar', exact: true }).boundingBox();
    if (!box) throw new Error('Missing button');
    const [x, y] = [box.x + box.width / 2, box.y + box.height / 2];
    if (pointer === 'dedo') {
      await page.touchscreen.tap(x, y);
      await page.touchscreen.tap(x, y);
    } else {
      await page.mouse.dblclick(x, y, { delay: 40 });
    }
    const result = page.getByText('Ainda não.', { exact: true });
    await expect(result).toBeVisible();
    await page.getByRole('button', { name: 'Continuar', exact: true }).click();
    await expect(result).toHaveCount(0);
  });
}

for (const id of ['a1-u03.ex.046', 'a1-u03.ex.073']) {
  test(`a pontuação fica ao lado da lacuna em ${id}`, async ({ page, isMobile }) => {
    test.skip(!isMobile, 'Muda a largura da janela: um projeto chega.');
    const { path, exercise, entries } = lessonAt('fillBlanks', id);
    await seed(page, entries);
    await page.goto(path);
    const sentence = page.locator('main p[lang="ro"]').first();
    const expectTogether = async (phase: string) => {
      for (let width = 320; width <= 430; width += 10) {
        await page.setViewportSize({ width, height: 844 });
        const stranded = await sentence.evaluate((element) => {
          const { left } = element.getBoundingClientRect();
          const walker = document.createTreeWalker(element, NodeFilter.SHOW_TEXT);
          const range = document.createRange();
          const found: string[] = [];
          while (walker.nextNode()) {
            const { data } = walker.currentNode as Text;
            if (!/^[,.!?:;…]/.test(data)) continue;
            range.setStart(walker.currentNode, 0);
            range.setEnd(walker.currentNode, 1);
            if (range.getBoundingClientRect().left - left < 4) found.push(data);
          }
          return found;
        });
        expect(stranded, `${phase}, a ${width} px`).toEqual([]);
      }
    };
    await expectTogether('por preencher');
    for (const [index, { answers }] of exercise.blanks.entries()) {
      await page
        .getByRole('textbox')
        .nth(index)
        .fill(answers[0] ?? '');
    }
    await expectTogether('preenchida');
    await page.getByRole('button', { name: 'Verificar', exact: true }).click();
    await expect(page.getByText('Certo.', { exact: true })).toBeVisible();
    await expectTogether('corrigida');
  });
}
