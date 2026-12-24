import { act, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { makeUnit } from '../../test/course.ts';
import { progressWith, storageWith } from '../../test/progress.ts';
import { renderApp } from '../../test/renderApp.tsx';
import { DAY } from '../../test/study.ts';

const links = () => within(screen.getByRole('main')).queryAllByRole('link');
const shown = () => links().map((link) => link.getAttribute('href')?.split('.').pop());
const firstLesson = () =>
  storageWith(progressWith(['l1'], { answers: { 'a1-u01.v.buna': [[1000, 3]] } }));

it('no primeiro dia, explica o que vai aparecer e leva à primeira lição', async () => {
  for (const [path, text] of [
    ['/words', /As palavras aparecem aqui/],
    ['/grammar', /As notas de gramática aparecem aqui/],
    ['/progress', /Quando começares a estudar/],
  ] as const) {
    const { unmount } = await renderApp(path);
    expect(await screen.findByText(text)).toBeVisible();
    expect(screen.getByRole('link', { name: 'Fazer uma lição' })).toHaveAttribute(
      'href',
      '/lesson/a1-u01.l1',
    );
    unmount();
  }
});

it('só mostra o que já apareceu numa lição a meio', async () => {
  const recorded = { startedAt: 1, entries: 1, isFinished: false };
  const progress = progressWith([], {
    lessons: { 'a1-u01.l1': { doneAt: null, bestScore: null, runs: 0, recorded } },
  });
  const { unmount } = await renderApp('/words', storageWith(progress));
  await screen.findByRole('searchbox');
  expect(shown()).toEqual(['buna', 'ma-numesc']);
  unmount();
  await renderApp('/grammar', storageWith(progress));
  expect(await screen.findByText(/As notas de gramática aparecem aqui/)).toBeVisible();
});

it.each([
  ['buna', ['buna']],
  ['MULȚUMESC', ['multumesc']],
  ['ola', ['buna']],
  ['xyz', []],
])('procurar «%s» nas palavras encontra %j', async (query, expected) => {
  await renderApp('/words', firstLesson());
  await userEvent.type(await screen.findByRole('searchbox'), query);
  expect(shown()).toEqual(expected);
});

it('sem resultados, limpa a pesquisa e volta ao princípio da lista', async () => {
  await renderApp('/words', firstLesson());
  await userEvent.type(await screen.findByRole('searchbox'), 'xyz');
  await userEvent.click(screen.getByRole('button', { name: 'Limpar pesquisa e filtros' }));
  await waitFor(() => {
    expect(shown().length).toBeGreaterThan(1);
  });
  expect(screen.getByRole('searchbox')).toHaveValue('');
  expect(screen.getByRole('heading', { level: 1 })).toHaveFocus();
});

it('filtra por estado e guarda os filtros ao abrir uma ficha', async () => {
  const { router } = await renderApp('/words', firstLesson());
  await screen.findByRole('searchbox');
  // Com uma só unidade, não há por que filtrar.
  expect(screen.queryByRole('radiogroup', { name: 'Unidade' })).toBeNull();
  await userEvent.click(screen.getByRole('radio', { name: 'A aprender' }));
  await waitFor(() => {
    expect(shown()).toEqual(['buna']);
  });
  await userEvent.click(links()[0] as HTMLElement);
  expect(await screen.findByText('interjeição')).toBeVisible();
  expect(screen.getByText('Pronúncia.')).toBeVisible();
  router.history.back();
  await screen.findByRole('searchbox');
  expect(shown()).toEqual(['buna']);
});

it('a ficha de um verbo mostra as formas com o nome de cada uma', async () => {
  await renderApp('/words/a1-u01.v.a-fi');
  const term = await screen.findByText('Ele, ela');
  expect(term.nextElementSibling).toHaveTextContent('este');
});

it('procura também na gramática, sem mostrar a marcação', async () => {
  await renderApp('/grammar', storageWith(progressWith(['l1', 'l2', 'l3', 'l4'])));
  await userEvent.type(await screen.findByRole('searchbox'), 'ghe');
  expect(shown()).toEqual(['ce-ci']);
  expect(screen.getByRole('main')).not.toHaveTextContent('[[');
});

describe('estado de cada palavra', () => {
  const NOW = Date.UTC(2026, 2, 23, 19);
  const ago = (days: number) => Math.floor((NOW - days * DAY) / 1000);
  afterEach(() => {
    vi.useRealTimers();
  });
  const open = (path: string) => {
    vi.useFakeTimers({ toFake: ['Date'], now: NOW });
    const progress = progressWith([], {
      lessons: { 't-u01.l1': { doneAt: 1, bestScore: 1, runs: 1, recorded } },
      answers: {
        // Acertos cada vez mais espaçados: já aguenta mais de três semanas.
        't-u01.v.l1-1': [
          [ago(20), 3],
          [ago(18), 3],
          [ago(7), 3],
        ],
        't-u01.v.l1-2': [[ago(0), 1]],
      },
    });
    return renderApp(path, storageWith(progress), { units: [makeUnit(1)] });
  };
  const recorded = { startedAt: 1, entries: 9, isFinished: true };

  it('nova, a aprender ou aprendida, também no filtro', async () => {
    const { router } = await open('/words');
    await screen.findByRole('searchbox');
    expect(links().map((link) => link.textContent)).toEqual([
      expect.stringContaining('Aprendida') as string,
      expect.stringContaining('A aprender') as string,
      expect.stringContaining('Nova') as string,
    ]);
    for (const [name, id] of [
      ['Aprendida', 'l1-1'],
      ['A aprender', 'l1-2'],
      ['Nova', 'l1-3'],
    ] as const) {
      await userEvent.click(screen.getByRole('radio', { name }));
      await waitFor(() => {
        expect(shown()).toEqual([id]);
      });
    }
    expect(router.state.location.search).toEqual({ state: 'new' });
  });

  it.each([
    ['l1-1', 'Aprendida', /^Volta à revisão dentro de 6 semanas\.$/],
    ['l1-2', 'A aprender', /^Volta à revisão amanhã\.$/],
    ['l1-3', 'Nova', /^Entra na revisão depois de a treinares/],
  ])('a ficha de %s diz em que ponto está e quando volta', async (id, state, text) => {
    await open(`/words/t-u01.v.${id}`);
    expect(await screen.findByText(text)).toBeVisible();
    expect(screen.getByText(state)).toBeVisible();
  });

  it('com a app aberta de um dia para o outro, diz que está na altura', async () => {
    await open('/words/t-u01.v.l1-2');
    await screen.findByText('Volta à revisão amanhã.');
    vi.setSystemTime(NOW + 3 * DAY);
    act(() => {
      document.dispatchEvent(new Event('visibilitychange'));
    });
    expect(await screen.findByText('Já está na altura de a rever.')).toBeVisible();
  });
});
