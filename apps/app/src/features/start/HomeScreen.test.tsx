import { screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { expect, it } from 'vitest';
import { makeUnit } from '../../test/course.ts';
import { failedTest, lessonsDone, progressWith, storageWith } from '../../test/progress.ts';
import { renderApp } from '../../test/renderApp.tsx';

const units = [1, 2, 3, 4, 5].map(makeUnit);
const path = () => screen.getByRole('heading', { name: 'Percurso do A1' }).parentElement;
/** Linhas das unidades, sem as das lições. */
const rows = () => {
  const [index] = within(path() ?? document.body).getAllByRole('list');
  return Array.from(index?.children ?? []).map((row) => row as HTMLElement);
};
const open = async (progress: ReturnType<typeof progressWith>) => {
  const view = await renderApp('/', storageWith(progress), { units, plannedUnits: 12 });
  await screen.findByRole('link', { name: 'Continuar' });
  return view;
};
/** Ligações que se veem: as de uma unidade recolhida não contam. */
const links = (row: HTMLElement) =>
  within(row)
    .queryAllByRole('link')
    .filter((link) => link.closest('details')?.open !== false);
/** Unidades 1 e 2 feitas; na 3, só a primeira lição. */
const inUnit3 = () =>
  progressWith([], {
    lessons: {
      ...lessonsDone('t-u01').lessons,
      ...lessonsDone('t-u02').lessons,
      ...lessonsDone('t-u03', ['l1']).lessons,
    },
  });

it('mostra todas as unidades, com a atual aberta, e quantas faltam no nível', async () => {
  await open(inUnit3());
  expect(screen.getByRole('heading', { level: 1, name: 'Titlu 3' })).toBeVisible();
  const [first, second, third, fourth, fifth, missing, ...rest] = rows();
  expect(rest).toEqual([]);
  if (!first || !second || !third || !fourth || !fifth || !missing) throw new Error('sem linhas');

  // As feitas ficam recolhidas, e abrem-se para repetir.
  for (const row of [first, second]) {
    expect(within(row).getAllByRole('img', { name: 'feita' })[0]).toBeVisible();
    expect(links(row)).toEqual([]);
  }
  await userEvent.click(within(first).getByText('Titlu 1'));
  expect(links(first)).toHaveLength(6);
  expect(within(first).getByRole('link', { name: /Lição 1\.2/ })).toHaveAttribute(
    'href',
    '/lesson/t-u01.l2',
  );

  expect(third).toHaveTextContent('1 de 6');
  expect(links(third)).toHaveLength(2);
  expect(within(third).getByRole('link', { name: /Lição 3\.2/ })).toHaveAttribute(
    'aria-current',
    'step',
  );
  // Destas só se sabe o título: ainda não abriram.
  for (const [i, row] of [fourth, fifth].entries()) {
    expect(row).toHaveTextContent(`Titlu ${i + 4} Título ${i + 4}`);
    expect(within(row).getByRole('img', { name: 'ainda fechada' })).toBeVisible();
    expect(links(row)).toEqual([]);
  }
  expect(missing).toHaveTextContent('Mais 7 unidades em preparação');
});

it('um teste por passar não tranca nada e fica à vista, com a unidade recolhida', async () => {
  const progress = inUnit3();
  progress.lessons['t-u01.test'] = failedTest;
  const { unmount } = await open(progress);
  expect(screen.getByRole('link', { name: 'Continuar' })).toHaveAttribute(
    'href',
    '/lesson/t-u03.l2',
  );
  const [first] = rows();
  if (!first) throw new Error('sem linhas');
  expect(first).toHaveTextContent('5 de 6');
  expect(within(first).getByText(/^Teste por passar: 60\s?%$/)).toBeVisible();
  // Com a unidade recolhida, é a única ligação que se vê.
  const [repeat, ...others] = links(first);
  expect(others).toEqual([]);
  expect(repeat).toHaveAccessibleName('Repetir o teste');
  expect(repeat).toHaveAttribute('href', '/lesson/t-u01.test');
  unmount();

  // A meio de uma nova tentativa, retoma-se.
  const recorded = { startedAt: 2000, entries: 3, isFinished: false };
  progress.lessons['t-u01.test'] = { ...failedTest, recorded };
  await open(progress);
  expect(screen.getByRole('link', { name: 'Retomar o teste' })).toBeVisible();
});

it('num nível novo, o anterior fica por baixo, com o que lá falta', async () => {
  const progress = inUnit3();
  progress.lessons['t-u02.test'] = failedTest;
  await renderApp('/', storageWith(progress), { units, plannedUnits: 12, inFirstLevel: 2 });
  await screen.findByRole('link', { name: 'Continuar' });
  expect(screen.getByRole('heading', { level: 1, name: 'Titlu 3' })).toBeVisible();
  expect(screen.getByText(/^Romeno · A2/i)).toBeVisible();
  const [now, before] = ['Percurso do A2', 'A1 Primeiros passos'].map(
    (name) => screen.getByRole('heading', { level: 2, name }).parentElement,
  );
  if (!now || !before) throw new Error('sem níveis');
  expect(now.compareDocumentPosition(before)).toBe(Node.DOCUMENT_POSITION_FOLLOWING);
  expect(now).toHaveTextContent('Mais 9 unidades em preparação');
  expect(within(before).getByText('Titlu 1')).toBeVisible();
  expect(within(before).getByRole('link', { name: 'Repetir o teste' })).toHaveAttribute(
    'href',
    '/lesson/t-u02.test',
  );
});

it('o nível seguinte continua à vista, e só se diz em preparação enquanto não tiver unidades', async () => {
  const options = { units, plannedUnits: 12 };
  const { unmount } = await renderApp('/', undefined, options);
  const soon = await screen.findByRole('heading', { name: 'Em preparação' });
  expect(soon.parentElement).toHaveTextContent('A2Vida quotidiana');
  unmount();
  await renderApp('/', undefined, { ...options, inFirstLevel: 3 });
  const next = await screen.findByRole('heading', { name: 'Níveis seguintes' });
  expect(next.parentElement).toHaveTextContent('A2Vida quotidiana');
  expect(screen.queryByRole('heading', { name: 'Em preparação' })).toBeNull();
});

it('depois de não passar no teste, pode repetir-se ou seguir já para a unidade seguinte', async () => {
  const lessons = lessonsDone('t-u01', ['l1', 'l2', 'l3', 'l4', 'rev']);
  await renderApp('/lesson/t-u01.test', storageWith(progressWith([], lessons)), { units });
  await userEvent.click(await screen.findByRole('button', { name: 'Começar o teste' }));
  for (let i = 0; i < 5; i++) {
    await userEvent.click(screen.getByRole('button', { name: 'Não sei' }));
    await userEvent.click(screen.getByRole('button', { name: 'Continuar' }));
  }
  expect(screen.getByRole('heading', { level: 1, name: 'Ainda não foi desta' })).toBeVisible();
  expect(screen.getByRole('button', { name: 'Repetir o teste' })).toBeVisible();
  expect(await screen.findByRole('link', { name: 'A seguir: Unidade 2' })).toHaveAttribute(
    'href',
    '/lesson/t-u02.l1',
  );
  await userEvent.click(screen.getByRole('link', { name: 'Voltar ao início' }));
  await screen.findByRole('heading', { level: 1, name: 'Titlu 2' });
  expect(screen.getByRole('link', { name: 'Repetir o teste' })).toBeVisible();
});

it('sem o teste passado, a unidade não conta como feita no nível', async () => {
  const progress = inUnit3();
  progress.lessons['t-u01.test'] = failedTest;
  await renderApp('/progress', storageWith(progress), { units, plannedUnits: 12 });
  expect(await screen.findByText('1 de 12 unidades feitas')).toBeVisible();
});
