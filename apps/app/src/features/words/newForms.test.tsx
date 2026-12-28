import { unitSchema, type Unit } from '@ponte/core';
import { screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it } from 'vitest';
import { makeUnit, word } from '../../test/course.ts';
import { lessonsDone, progressWith, storageWith } from '../../test/progress.ts';
import { renderApp } from '../../test/renderApp.tsx';

const ITEM = 't-u01.v.l1-1';
const first = makeUnit(1);
/** A segunda unidade começa por juntar o particípio a uma palavra da primeira. */
const second: Unit = (() => {
  const unit = makeUnit(2);
  const [lesson, ...others] = unit.lessons;
  if (!lesson) throw new Error('Unit without lessons');
  return unitSchema.parse({
    ...unit,
    newForms: [
      {
        id: 't-u02.f.one',
        item: ITEM,
        forms: { participle: 'lucrat' },
        marks: { participle: 'lucr[at]' },
        examples: [{ target: 'Am lucrat.', source: 'Trabalhei.' }],
      },
    ],
    lessons: [
      {
        ...lesson,
        steps: [{ id: 't-u02.l1.s.forms', type: 'forms', items: ['t-u02.f.one'] }, ...lesson.steps],
      },
      ...others,
    ],
  });
})();
const units = [first, second];
const before = () => storageWith(progressWith([], lessonsDone('t-u01')));
const after = () =>
  storageWith(
    progressWith([], {
      lessons: {
        ...lessonsDone('t-u01').lessons,
        't-u02.l1': {
          doneAt: null,
          bestScore: null,
          runs: 0,
          recorded: { startedAt: 2000, entries: 1, isFinished: false },
        },
      },
    }),
  );

describe('uma forma nova de uma palavra antiga', () => {
  it('aparece na lição ao lado da palavra que já se conhece', async () => {
    await renderApp('/lesson/t-u02.l1', before(), { units });
    expect(
      await screen.findByRole('heading', { level: 1, name: /forma nova/ }),
    ).toBeInTheDocument();
    const main = within(screen.getByRole('main'));
    expect(main.getByRole('heading', { level: 2 })).toHaveTextContent(word(0).target);
    expect(main.getByText(word(0).source)).toHaveAttribute('lang', 'pt-PT');
    expect(main.getByText('Particípio').nextElementSibling).toHaveTextContent('lucrat');
    expect(main.getByText('Trabalhei.')).toBeVisible();
  });

  it('também com a lição aberta diretamente, sem nada feito', async () => {
    await renderApp('/lesson/t-u02.l1', undefined, { units });
    expect(await screen.findByRole('heading', { level: 2 })).toHaveTextContent(word(0).target);
  });

  it('só está na ficha da palavra depois desse passo', async () => {
    const { unmount } = await renderApp(`/words/${ITEM}`, before(), { units });
    await screen.findByRole('heading', { level: 1 });
    expect(screen.queryByText('Particípio')).toBeNull();
    unmount();
    await renderApp(`/words/${ITEM}`, after(), { units });
    expect((await screen.findByText('Particípio')).nextElementSibling).toHaveTextContent('lucrat');
  });

  it('serve para procurar a palavra', async () => {
    for (const [storage, count] of [
      [before(), 0],
      [after(), 1],
    ] as const) {
      const { unmount } = await renderApp('/words', storage, { units });
      await userEvent.type(await screen.findByRole('searchbox'), 'lucrat');
      expect(within(screen.getByRole('main')).queryAllByRole('link')).toHaveLength(count);
      unmount();
    }
  });
});
