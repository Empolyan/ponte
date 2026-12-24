import { screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { expect, it, vi } from 'vitest';
import { createMemoryStorage } from '../../storage/memoryStorage.ts';
import { renderApp } from '../../test/renderApp.tsx';
import { handleBackButton } from './backButton.ts';

const title = (name: string | RegExp) => screen.findByRole('heading', { level: 1, name });

it('anda para trás e só sai no Início', async () => {
  const exit = vi.fn();
  const { router } = await renderApp('/settings');
  await title('Definições');

  // Aberta diretamente: vai para o Início em vez de sair.
  handleBackButton(router, exit);
  await waitFor(() => {
    expect(router.state.location.pathname).toBe('/');
  });
  expect(exit).not.toHaveBeenCalled();

  await router.navigate({ to: '/words' });
  handleBackButton(router, exit);
  await waitFor(() => {
    expect(router.state.location.pathname).toBe('/');
  });
  expect(exit).not.toHaveBeenCalled();

  handleBackButton(router, exit);
  expect(exit).toHaveBeenCalledOnce();
});

it('a meio de uma lição que não se consegue guardar pergunta primeiro, e volta a carregar fecha a pergunta', async () => {
  const exit = vi.fn();
  const storage = createMemoryStorage();
  storage.update = () => Promise.reject(new Error('full'));
  const { router } = await renderApp('/lesson/a1-u01.l1', storage);
  await title(/palavras novas/);
  await userEvent.click(screen.getByRole('button', { name: 'Continuar' }));
  await screen.findByText(/Não é possível guardar/);

  handleBackButton(router, exit);
  expect(await screen.findByRole('alertdialog')).toBeVisible();
  handleBackButton(router, exit);
  await waitFor(() => {
    expect(screen.queryByRole('alertdialog')).toBeNull();
  });
  expect(router.state.location.pathname).toBe('/lesson/a1-u01.l1');
  expect(exit).not.toHaveBeenCalled();
});
