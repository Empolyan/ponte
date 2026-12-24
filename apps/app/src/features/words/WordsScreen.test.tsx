import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { expect, it } from 'vitest';
import { renderApp } from '../../test/renderApp.tsx';

const shown = () =>
  within(screen.getByRole('main'))
    .queryAllByRole('link')
    .map((link) => link.getAttribute('href')?.split('.').pop());

it.each([
  ['casa', ['casa']],
  ['CASĂ', ['casa']],
  ['frati', ['frate']],
  ['irmao', ['frate']],
  ['o casă', ['casa']],
  ['um irmão', ['frate']],
  ['  ', ['animal', 'casa', 'copil', 'familie', 'frate', 'mama']],
  ['xyz', []],
])('procurar «%s» nas palavras encontra %j', async (query, expected) => {
  await renderApp('/words');
  await userEvent.type(await screen.findByRole('searchbox'), query);
  expect(shown()).toEqual(expected);
});

it('filtra por unidade e estado, e guarda os filtros ao abrir uma ficha', async () => {
  const { router } = await renderApp('/words');
  await screen.findByRole('searchbox');
  const filter = (group: string, name: string) =>
    userEvent.click(
      within(screen.getByRole('radiogroup', { name: group })).getByRole('radio', { name }),
    );
  await filter('Unidade', '3');
  await waitFor(() => {
    expect(shown()).toEqual(['animal', 'copil', 'familie', 'frate', 'mama']);
  });
  await filter('Estado', 'Aprendida');
  await waitFor(() => {
    expect(shown()).toEqual(['frate', 'mama']);
  });
  await userEvent.click(within(screen.getByRole('main')).getAllByRole('link')[0] as HTMLElement);
  expect(await screen.findByText('nome masculino')).toBeVisible();
  router.history.back();
  await screen.findByRole('searchbox');
  expect(shown()).toEqual(['frate', 'mama']);
});

it('procura também na gramática, sem mostrar a marcação', async () => {
  await renderApp('/grammar');
  await userEvent.type(await screen.findByRole('searchbox'), 'aveti');
  expect(shown()).toEqual(['a-avea']);
  expect(screen.getByRole('main')).not.toHaveTextContent('[[');
});
