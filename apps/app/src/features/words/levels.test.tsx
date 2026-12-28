import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { expect, it } from 'vitest';
import { makeUnit } from '../../test/course.ts';
import { lessonsDone, progressWith, storageWith } from '../../test/progress.ts';
import { renderApp } from '../../test/renderApp.tsx';

/** Duas unidades no A1 e duas no A2: os números 1 e 2 repetem-se. */
const course = { units: [1, 2, 3, 4].map(makeUnit), inFirstLevel: 2 };
const done = (...units: string[]) =>
  storageWith(
    progressWith([], {
      lessons: Object.fromEntries(
        units.flatMap((unit) => Object.entries(lessonsDone(unit).lessons)),
      ),
    }),
  );
const everything = () => done('t-u01', 't-u02', 't-u03', 't-u04');
const group = (name: string) => screen.getByRole('radiogroup', { name });
const choices = (name: string) =>
  within(group(name))
    .getAllByRole('radio')
    .map((radio) => radio.closest('label')?.textContent);
const choose = (name: string, option: string) =>
  userEvent.click(within(group(name)).getByRole('radio', { name: option }));
/** Unidades das palavras que estão na lista. */
const listed = () => [
  ...new Set(
    within(screen.getByRole('main'))
      .queryAllByRole('link')
      .map((link) => link.getAttribute('href')?.match(/t-u\d+/)?.[0]),
  ),
];

it('com dois níveis, escolhe-se primeiro o nível e depois a unidade', async () => {
  const { router } = await renderApp('/words', everything(), course);
  await screen.findByRole('searchbox');
  expect(choices('Nível')).toEqual(['Todos', 'A1', 'A2']);
  // Sem nível escolhido, «1» não dizia de qual.
  expect(screen.queryByRole('radiogroup', { name: 'Unidade' })).toBeNull();

  await choose('Nível', 'A2');
  await waitFor(() => {
    expect(new Set(listed())).toEqual(new Set(['t-u03', 't-u04']));
  });
  expect(choices('Unidade')).toEqual(['Todas', '1', '2']);
  await choose('Unidade', '1');
  await waitFor(() => {
    expect(listed()).toEqual(['t-u03']);
  });
  expect(router.state.location.search).toEqual({ level: 'A2', unit: 1 });

  // Noutro nível, a mesma unidade era outra: volta a «Todas».
  await choose('Nível', 'A1');
  await waitFor(() => {
    expect(new Set(listed())).toEqual(new Set(['t-u01', 't-u02']));
  });
  expect(router.state.location.search).toEqual({ level: 'A1' });
});

it('com um só nível, continua a escolher-se logo a unidade', async () => {
  await renderApp('/words', done('t-u01', 't-u02'), course);
  await screen.findByRole('searchbox');
  expect(screen.queryByRole('radiogroup', { name: 'Nível' })).toBeNull();
  await choose('Unidade', '2');
  await waitFor(() => {
    expect(listed()).toEqual(['t-u02']);
  });
});

it('um endereço antigo, só com a unidade, não mistura dois níveis', async () => {
  await renderApp('/words?unit=1', everything(), course);
  await screen.findByRole('searchbox');
  expect(new Set(listed())).toEqual(new Set(['t-u01', 't-u02', 't-u03', 't-u04']));
});

it.each(['/words/t-u03.v.l1-1', '/grammar/t-u03.g.l1'])(
  'a ficha %s diz o nível da unidade',
  async (path) => {
    await renderApp(path, everything(), course);
    expect(await screen.findByText('A2 · Unidade 1')).toBeVisible();
  },
);

it('a lista da gramática diz o nível de cada unidade', async () => {
  await renderApp('/grammar', everything(), course);
  await screen.findByRole('searchbox');
  expect(screen.getAllByText('A1 · Unidade 1')).toHaveLength(4);
  expect(screen.getAllByText('A2 · Unidade 1')).toHaveLength(4);
});
