import { screen, within } from '@testing-library/react';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { makeUnit } from '../../test/course.ts';
import { lessonsDone, progressWith, storageWith } from '../../test/progress.ts';
import { renderApp } from '../../test/renderApp.tsx';
import { DAY } from '../../test/study.ts';

const NOW = Date.UTC(2026, 2, 23, 19);
const units = [makeUnit(1), makeUnit(2)];
/** Instante há `days` dias, em segundos. */
const ago = (days: number) => Math.floor((NOW - days * DAY) / 1000);

beforeEach(() => {
  vi.useFakeTimers({ toFake: ['Date'], now: NOW });
});
afterEach(() => {
  vi.useRealTimers();
});

it('mostra só números verdadeiros', async () => {
  const progress = progressWith([], {
    lessons: {
      ...lessonsDone('t-u01').lessons,
      ...lessonsDone('t-u02', ['l1', 'l2']).lessons,
    },
    seconds: { '2025-01-01': 3600, '2026-03-23': 120 },
    exercises: { total: 8, right: 6 },
    answers: {
      // Três acertos cada vez mais espaçados: aguenta mais de três semanas.
      't-u01.v.l1-1': [
        [ago(20), 3],
        [ago(18), 3],
        [ago(7), 3],
      ],
      // Volta amanhã.
      't-u01.v.l1-2': [[ago(0), 1]],
      // Volta depois de amanhã.
      't-u02.v.l1-1': [[ago(0), 3]],
      // As notas entram na previsão, mas não são palavras.
      't-u01.g.l1': [[ago(0), 1]],
    },
  });
  await renderApp('/progress', storageWith(progress), { units, plannedUnits: 12 });
  const stat = async (name: string) => (await screen.findByText(name)).nextElementSibling;
  expect(await stat('Palavras aprendidas')).toHaveTextContent(/^1$/);
  expect(await stat('Palavras a aprender')).toHaveTextContent(/^2$/);
  expect(await stat('Lições feitas')).toHaveTextContent(/^6$/);
  expect(await stat('Respostas certas à primeira')).toHaveTextContent(/^75\s?%$/);
  expect(await stat('Tempo total')).toHaveTextContent('1 h 2 min');
  expect(screen.getByText('1 de 12 unidades feitas')).toBeVisible();
  expect(screen.getByRole('heading', { name: 'A1 Primeiros passos' })).toBeVisible();

  const forecast = screen.getByRole('heading', { name: 'Próximos dias' }).parentElement;
  const days = within(forecast ?? document.body).getAllByRole('listitem');
  expect(days.slice(0, 3).map(({ textContent }) => textContent.replace(/\s+/g, ' '))).toEqual([
    'amanhã 2',
    'quarta-feira 1',
    'quinta-feira 0',
  ]);
});
