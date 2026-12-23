import { createMemoryHistory } from '@tanstack/react-router';
import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it } from 'vitest';
import { App } from './App.tsx';
import { createAppRouter } from './router.ts';

const renderAt = (path: string) =>
  render(
    <App
      router={createAppRouter({
        basepath: '/',
        history: createMemoryHistory({ initialEntries: [path] }),
      })}
    />,
  );

describe('App', () => {
  it('mostra o curso e os quatro níveis', async () => {
    renderAt('/');
    expect(await screen.findByRole('heading', { level: 1 })).toHaveTextContent(/romeno/i);
    const levels = within(screen.getByRole('list', { name: 'Níveis do curso' }));
    expect(levels.getAllByRole('listitem')).toHaveLength(4);
  });

  it('navega para o ecrã Sobre', async () => {
    renderAt('/');
    await userEvent.click(await screen.findByRole('link', { name: 'Sobre' }));
    expect(await screen.findByRole('heading', { level: 1, name: 'Sobre' })).toBeVisible();
  });

  it('mostra uma página própria para endereços que não existem', async () => {
    renderAt('/nada');
    expect(await screen.findByText('Esta página não existe')).toBeVisible();
  });
});
