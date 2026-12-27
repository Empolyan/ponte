import type { GrammarNote } from '@ponte/core';
import { expect, test, type Page } from '@playwright/test';
import { expectNoViolations } from './checks.ts';
import { allUnits, units } from './unit.ts';

test.describe.configure({ mode: 'parallel' });
// O service worker entregava o conteúdo sem passar pelo `route`.
test.use({ serviceWorkers: 'block' });
test.skip(({ isMobile }) => !isMobile, 'O tamanho do ecrã já vem do próprio teste.');

const openNote = async (page: Page, id: string) => {
  await page.goto(`./grammar/${id}`);
  await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
};

/** Em cada tamanho, a tabela inteira cabe no ecrã, e o ecrã não desliza para o lado. */
async function expectTablesFit(page: Page, name: string) {
  for (const width of [320, 360, 390]) {
    await page.setViewportSize({ width, height: 640 });
    for (const fontSize of ['100%', '200%']) {
      const { overflow, letters } = await page.evaluate((size) => {
        document.documentElement.style.fontSize = size;
        const regions = [...document.querySelectorAll('[role="region"]')];
        return {
          overflow: [document.documentElement, ...regions].map(
            (element) => element.scrollWidth - element.clientWidth,
          ),
          letters: [...document.querySelectorAll('td [lang="ro"]')].map((element) =>
            parseFloat(getComputedStyle(element).fontSize),
          ),
        };
      }, fontSize);
      const where = `${name}, ${width} px, letra a ${fontSize}`;
      expect(Math.max(...overflow), where).toBeLessThanOrEqual(0);
      // Encolher para caber não pode deixar o romeno por ler.
      expect(Math.min(...letters), where).toBeGreaterThan(width < 360 ? 15 : 16);
    }
  }
  await page.evaluate(() => {
    document.documentElement.style.fontSize = '';
  });
}

test('as tabelas do curso leem-se inteiras num telemóvel, também com letra a 200%', async ({
  page,
}) => {
  test.slow();
  for (const { id, tables } of allUnits.flatMap(({ grammar }) => grammar)) {
    if (tables.length === 0) continue;
    await openNote(page, id);
    await expectTablesFit(page, id);
  }
});

type Table = GrammarNote['tables'][number];
const PEOPLE = ['[[eu]]', '[[tu]]', '[[el]], [[ea]]', '[[noi]]', '[[voi]], [[dumneavoastră]]'];
const conjugation = (caption: string, verbs: Record<string, string>): Table => ({
  caption,
  headers: ['Pessoa', ...Object.keys(verbs).map((verb) => `[[a ${verb}]]`)],
  rows: PEOPLE.map((person, index) => [
    person,
    ...Object.values(verbs).map((forms) => `[[${forms.split(' ')[index] ?? ''}]]`),
  ]),
});

/** Tabelas que o curso ainda não tem: quatro colunas, com verbos curtos e compridos. */
const wide: Table[] = [
  conjugation('Três verbos curtos', {
    vedea: 'văd vezi vede vedem vedeți',
    coborî: 'cobor cobori coboară coborâm coborâți',
    dormi: 'dorm dormi doarme dormim dormiți',
  }),
  conjugation('Três verbos compridos', {
    înțelege: 'înțeleg înțelegi înțelege înțelegem înțelegeți',
    cumpăra: 'cumpăr cumperi cumpără cumpărăm cumpărați',
    povesti: 'povestesc povestești povestește povestim povestiți',
  }),
  {
    caption: 'As quatro formas',
    headers: ['Masculino e neutro', 'Feminino', 'Plural masculino', 'Plural feminino e neutro'],
    rows: [['[[frumos]]', '[[frumoasă]]', '[[frumoși]]', '[[frumoase]]']],
  },
];

test('uma conjugação de três verbos lê-se inteira num telemóvel', async ({ page }) => {
  const [unit] = units;
  const [note] = unit?.grammar ?? [];
  if (!unit || !note) throw new Error('Missing note');
  const grammar = unit.grammar.map((entry) => (entry === note ? { ...note, tables: wide } : entry));
  await page.route(/\/unit-[^/]*\.js/, async (route) => {
    const response = await route.fetch();
    // O ficheiro só com o título da unidade não traz as notas.
    const isUnit = (await response.text()).includes(note.id);
    if (!isUnit) return route.fulfill({ response });
    const body = `export default ${JSON.stringify({ ...unit, grammar })};`;
    return route.fulfill({ contentType: 'text/javascript', body });
  });
  await openNote(page, note.id);
  await expect(page.getByRole('table')).toHaveCount(wide.length);
  await expectTablesFit(page, 'quatro colunas');

  // Com a pessoa por cima dos verbos, continua a ser uma tabela para quem usa leitor de ecrã.
  await page.setViewportSize({ width: 360, height: 640 });
  const table = page.getByRole('table', { name: 'Três verbos compridos' });
  await expect(table.getByRole('row')).toHaveCount(1 + PEOPLE.length);
  const [person, form] = await table
    .getByRole('cell')
    .evaluateAll((cells) => cells.slice(0, 2).map((cell) => cell.getBoundingClientRect().top));
  expect(form).toBeGreaterThan(person ?? Infinity);
  await expectNoViolations(page, 'quatro colunas');
});
