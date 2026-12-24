import { screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { expect, it, vi } from 'vitest';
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

it('a meio de uma lição pergunta primeiro, e volta a carregar fecha a pergunta', async () => {
  const exit = vi.fn();
  const { router } = await renderApp('/lesson');
  await title('Escolhe o artigo certo.');
  await userEvent.click(screen.getByRole('radio', { name: 'un' }));
  await userEvent.click(screen.getByRole('button', { name: 'Verificar' }));

  handleBackButton(router, exit);
  expect(await screen.findByRole('alertdialog')).toBeVisible();
  handleBackButton(router, exit);
  await waitFor(() => {
    expect(screen.queryByRole('alertdialog')).toBeNull();
  });
  expect(router.state.location.pathname).toBe('/lesson');
  expect(exit).not.toHaveBeenCalled();
});
