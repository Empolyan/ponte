import { unitSchema, type Unit } from '@ponte/core';
import { screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { expect, it } from 'vitest';
import { makeUnit } from '../../test/course.ts';
import { progressWith, storageWith } from '../../test/progress.ts';
import { renderApp } from '../../test/renderApp.tsx';

/** Uma lição com uma só tradução, e três palavras que só um sinal separa de outras. */
const unitWith = (answer: string): Unit => {
  const unit = makeUnit(1);
  const [first, second, third, ...words] = unit.vocab;
  const [lesson, ...lessons] = unit.lessons;
  if (!first || !second || !third || !lesson) throw new Error('Unit without words');
  const exercise = {
    id: 't-u01.ex.one',
    type: 'translation',
    direction: 'sourceToTarget',
    trains: { vocab: [first.id], grammar: [] },
    explanation: 'Assim.',
    prompt: 'Frase.',
    answers: [answer],
  };
  return unitSchema.parse({
    ...unit,
    vocab: [
      { ...first, target: 'fată', translations: ['rapariga'], forms: { definite: 'fata' } },
      { ...second, target: 'a cumpăra', forms: { 'present-3sg': 'cumpără' } },
      { ...third, target: 'sa', translations: ['sua'] },
      ...words,
    ],
    exercises: [...unit.exercises, exercise],
    lessons: [
      { ...lesson, steps: [{ id: 't-u01.s.one', type: 'exercise', exercise: exercise.id }] },
      ...lessons,
    ],
  });
};
const answer = async (right: string, typed: string) => {
  const progress = progressWith([], {
    lessons: {
      't-u01.l2': {
        doneAt: 1,
        bestScore: 1,
        runs: 1,
        recorded: { startedAt: 1, entries: 9, isFinished: true },
      },
    },
  });
  await renderApp('/lesson/t-u01.l1', storageWith(progress), { units: [unitWith(right)] });
  await userEvent.type(await screen.findByRole('textbox'), `${typed}{Enter}`);
  expect(screen.getByText('Quase certo.')).toBeVisible();
};
const note = () => screen.queryByText(/também existe/);

it('diz que ficou escrita outra forma da mesma palavra, e qual', async () => {
  await answer('O fată.', 'o fata');
  expect(note()).toHaveTextContent(
    '«fata» também existe, mas é outra forma da palavra: com artigo definido.',
  );
  expect(note()?.querySelector('[lang="ro"]')).toHaveTextContent('fata');
  // O aviso do sinal continua lá.
  expect(screen.getByText(/^Falta o arco/)).toBeVisible();
});

it('diz que é a forma do dicionário', async () => {
  await answer('Ea cumpără.', 'ea cumpăra');
  expect(note()).toHaveTextContent(
    '«cumpăra» também existe, mas é a forma do dicionário: a cumpăra.',
  );
});

it('diz que é outra palavra', async () => {
  await answer('Să!', 'sa');
  expect(note()).toHaveTextContent('«sa» também existe, mas é outra palavra: «sua».');
});

it('não diz nada quando sem o sinal não fica palavra nenhuma', async () => {
  await answer('Bună!', 'buna');
  expect(note()).toBeNull();
});
