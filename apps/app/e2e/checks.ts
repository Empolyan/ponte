import AxeBuilder from '@axe-core/playwright';
import { expect, test, type Locator, type Page } from '@playwright/test';

/** Sem falhas de acessibilidade no que está no ecrã. */
export async function expectNoViolations(page: Page, name: string) {
  // As animações de entrada mudam a opacidade: o contraste mede-se no fim.
  await page.evaluate(() =>
    Promise.allSettled(document.getAnimations().map((animation) => animation.finished)),
  );
  const { violations } = await new AxeBuilder({ page }).analyze();
  expect(violations, name).toEqual([]);
}

/** Espera até a app estar toda guardada no dispositivo. Demora mais à medida que o curso cresce. */
export async function waitForOffline(page: Page) {
  // Quando todos os testes arrancam ao mesmo tempo, guardar a app toda já passou de meio minuto.
  test.setTimeout(150_000);
  await page.goto('./about');
  await expect(page.getByText('já funciona sem internet')).toBeVisible({ timeout: 90_000 });
}

const sizes = [
  ...[320, 390, 768, 1280].map((width) => ({ width, height: 700 })),
  // Telemóvel com o teclado aberto.
  { width: 360, height: 400 },
];

/**
 * Nada fora do ecrã, cortado ou demasiado pequeno para o dedo, em todos os tamanhos e com letra a
 * 100 % e a 200 %. Muda só a janela, sem repetir o caminho até aqui: é o que torna estes testes
 * rápidos.
 */
export async function expectNothingCut(page: Page, name: string) {
  const before = page.viewportSize();
  for (const size of sizes) {
    await page.setViewportSize(size);
    for (const fontSize of ['100%', '200%']) {
      const problems = await page.evaluate(
        ({ width, fontSize }) => {
          document.documentElement.style.fontSize = fontSize;
          const found: string[] = [];
          const { scrollWidth } = document.documentElement;
          if (scrollWidth > width) found.push(`desliza para o lado: ${scrollWidth}`);
          for (const element of document.querySelectorAll<HTMLElement>('body *')) {
            // Só para leitores de ecrã, ou tabelas que deslizam sozinhas.
            if (element.closest('.sr-only, svg, table')) continue;
            const { left, right, width: wide, height: tall } = element.getBoundingClientRect();
            // Escondido, ou só para leitores de ecrã.
            if (wide <= 1 || tall <= 1) continue;
            const label = `${element.tagName} ${element.textContent.slice(0, 30)}`;
            if (right > width + 1 || left < -1) found.push(`fora do ecrã: ${label}`);
            if (element.scrollWidth > element.clientWidth + 1 && element.matches('button, label')) {
              found.push(`texto cortado: ${label}`);
            }
            const isTarget = element.matches('a, button, summary, label:has(input)');
            if (isTarget && (tall < 43.5 || wide < 43.5)) {
              found.push(`alvo pequeno (${Math.round(wide)}×${Math.round(tall)}): ${label}`);
            }
          }
          return found;
        },
        { width: size.width, fontSize },
      );
      expect(problems, `${name}, ${size.width} × ${size.height}, letra a ${fontSize}`).toEqual([]);
    }
  }
  await page.evaluate(() => {
    document.documentElement.style.fontSize = '';
  });
  if (before) await page.setViewportSize(before);
}

/**
 * Mede as linhas de texto de cada elemento. `between` e `after` são o espaço livre, em em, por baixo da
 * vírgula de um «ș»: até às letras da linha seguinte e, na última linha, até ao fim do elemento.
 */
export const linesOf = (elements: Locator) =>
  elements.evaluateAll((found) => {
    const context = document.createElement('canvas').getContext('2d');
    if (!context) throw new Error('Missing canvas');
    return found.map((element) => {
      const { bottom, height } = element.getBoundingClientRect();
      const walker = document.createTreeWalker(element, NodeFilter.SHOW_TEXT);
      const texts: Text[] = [];
      while (walker.nextNode()) texts.push(walker.currentNode as Text);
      const words = texts.flatMap((text) => {
        const parent = text.parentElement;
        if (!parent || !text.data.trim()) return [];
        // Uma caixa vazia assenta na linha de base.
        const probe = document.createElement('span');
        probe.style.display = 'inline-block';
        text.before(probe);
        const baseline = probe.getBoundingClientRect().bottom;
        probe.remove();
        const { fontSize, fontWeight, fontFamily } = getComputedStyle(parent);
        context.font = `${fontWeight} 1000px ${fontFamily}`;
        const comma = context.measureText('șț').actualBoundingBoxDescent / 1000;
        const tall = context.measureText('ld').actualBoundingBoxAscent / 1000;
        return [{ baseline, size: parseFloat(fontSize), comma, tall }];
      });
      const last = Math.max(...words.map(({ baseline }) => baseline));
      let [between, after] = [Infinity, Infinity];
      for (const { baseline, size, comma, tall } of words) {
        const next = words.map((word) => word.baseline).filter((line) => line > baseline + 2);
        if (next.length > 0) {
          between = Math.min(between, (Math.min(...next) - baseline) / size - tall - comma);
        } else after = Math.min(after, (bottom - last) / size - comma);
      }
      return { height, between, after };
    });
  });
