import { screen } from '@testing-library/react';
import { afterEach, beforeEach, expect, it } from 'vitest';
import { makeUnit } from '../../test/course.ts';
import { fakeUpdate } from '../../test/pwa-register.ts';
import { renderApp } from '../../test/renderApp.tsx';

const units = [makeUnit(1)];
const update = () => screen.queryByRole('button', { name: 'Atualizar' });

beforeEach(() => {
  fakeUpdate.isWaiting = true;
});
afterEach(() => {
  fakeUpdate.isWaiting = false;
});

it('avisa de uma versão nova, mas nunca a meio de uma lição', async () => {
  const { unmount } = await renderApp('/', undefined, { units });
  await screen.findByRole('heading', { level: 1 });
  expect(update()).toBeVisible();
  unmount();
  await renderApp('/lesson/t-u01.l1', undefined, { units });
  await screen.findByRole('heading', { level: 1 });
  expect(update()).toBeNull();
});

it('avisa quando a lição ainda não existe na versão antiga', async () => {
  await renderApp('/lesson/t-u09.l1', undefined, { units });
  await screen.findByRole('heading', { level: 1, name: 'Esta página não existe' });
  expect(update()).toBeVisible();
});
