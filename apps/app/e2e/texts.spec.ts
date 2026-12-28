import type { Exercise, Step, Unit } from '@ponte/core';
import { expect, test } from '@playwright/test';
import { expectNothingCut, expectNoViolations } from './checks.ts';
import { allUnits, walkLesson } from './unit.ts';

test.describe.configure({ mode: 'parallel' });
// O service worker entregava o conteúdo sem passar pelo `route`.
test.use({ serviceWorkers: 'block' });

const [first] = allUnits;
const [lesson] = first?.lessons ?? [];
/** O diálogo mais comprido do curso: mais texto do que um exercício de ler costuma ter. */
const [longest] = allUnits
  .flatMap(({ dialogues }) => dialogues)
  .toSorted((a, b) => b.lines.length - a.lines.length);
if (!first || !lesson || !longest) throw new Error('Missing content');

const common = {
  trains: { vocab: ['a1-u01.v.a-fi'], grammar: [] },
  explanation: 'A resposta está na primeira linha.',
};
const phrases = longest.lines.map(({ target, source }) => ({ target, source }));
const join = (side: 'target' | 'source') => phrases.map((phrase) => phrase[side]).join(' ');
const exercises: Exercise[] = [
  {
    ...common,
    id: 'a1-u01.ex.text-read',
    type: 'reading',
    title: longest.title,
    paragraphs: phrases,
    questions: [1, 2].map((n) => ({
      id: `q${n}`,
      question: `Pergunta ${n}: sobre o que é que estas pessoas estão a falar?`,
      questionSide: 'source',
      optionsSide: 'source',
      options: ['Sobre o que está no texto', 'Sobre outra coisa'].map((text, index) => ({
        id: `o${index}`,
        text,
        correct: index === 0,
      })),
    })),
  },
  {
    ...common,
    id: 'a1-u01.ex.text-write',
    type: 'freeWriting',
    prompt: 'Escreve a um amigo.\nDiz quem és, de onde és e o que fazes.',
    minWords: 40,
    maxWords: 60,
    modelAnswer: { target: join('target'), source: join('source') },
    checklist: ['Comecei por dizer quem sou.', 'Usei pelo menos dois verbos diferentes na frase.'],
  },
];
const steps: Step[] = [
  { id: 'a1-u01.l1.s.forms', type: 'forms', items: ['a1-u01.f.a-fi'] },
  ...exercises.map(({ id }): Step => ({ id: `${id}.s`, type: 'exercise', exercise: id })),
];
/** A primeira unidade, com uma lição só de formas novas, ler e escrever. */
const unit: Unit = {
  ...first,
  exercises: [...first.exercises, ...exercises],
  newForms: [
    {
      id: 'a1-u01.f.a-fi',
      item: 'a1-u01.v.a-fi',
      forms: { participle: 'fost', 'subjunctive-3': 'să fie' },
      marks: { participle: 'fos[t]' },
      examples: phrases.slice(0, 1),
    },
  ],
  lessons: [{ ...lesson, steps }, ...first.lessons.slice(1)],
};

test('formas novas, ler e escrever: acessíveis e sem nada cortado', async ({ page }, {
  project,
}) => {
  test.slow();
  await page.route(/\/unit-[^/]*\.js/, async (route) => {
    const response = await route.fetch();
    // O ficheiro só com o título da unidade não traz os exercícios.
    const isUnit = (await response.text()).includes('a1-u01.ex.001');
    if (!isUnit) return route.fulfill({ response });
    const body = `export default ${JSON.stringify(unit)};`;
    return route.fulfill({ contentType: 'text/javascript', body });
  });
  await page.goto(`./lesson/${lesson.id}`);
  await walkLesson(
    page,
    {
      id: lesson.id,
      steps,
      exercises: new Map(exercises.map((exercise) => [exercise.id, exercise])),
    },
    {
      onScreen: async (name) => {
        await page.screenshot({
          path: test.info().outputPath(`${name.replace(/[^\w-]+/g, '-')}.png`),
          fullPage: true,
        });
        await expectNoViolations(page, name);
        if (project.name === 'mobile') await expectNothingCut(page, name);
      },
    },
  );
  await expect(page.getByRole('heading', { level: 1, name: 'Lição terminada' })).toBeFocused();
});
