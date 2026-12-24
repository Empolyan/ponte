import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { expect, it } from 'vitest';
import { progressWith, storageWith } from '../../test/progress.ts';
import { renderApp } from '../../test/renderApp.tsx';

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
