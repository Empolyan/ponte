import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it } from 'vitest';
import { renderApp } from './test/renderApp.tsx';

describe('App', () => {
  it('mostra a próxima lição, o percurso e os outros níveis', async () => {
    await renderApp('/');
    expect(await screen.findByRole('heading', { level: 1 })).toHaveAttribute('lang', 'ro');
    expect(screen.getByText(/Romeno · A1/i)).toBeVisible();
    expect(screen.getByText('Os dados são de exemplo.')).toBeVisible();
    expect(screen.getByRole('link', { name: 'Continuar' })).toHaveAttribute('href', '/lesson');

    const path = screen.getByRole('heading', { name: 'Percurso do A1' }).parentElement;
    const units = within(path ?? document.body).getAllByRole('listitem');
    expect(units).toHaveLength(6);
    // Só a unidade em curso abre.
    const open = units.filter((unit) => within(unit).queryByRole('link'));
    expect(open).toEqual([units[2]]);
    expect(units[5]).toHaveTextContent('por fazer');

    const later = screen.getByRole('heading', { name: 'Em preparação' }).parentElement;
    for (const level of ['A2', 'B1', 'B2']) expect(later).toHaveTextContent(level);
  });

  it('ao mudar de ecrã, leva o foco e o título do documento', async () => {
    await renderApp('/');
    await userEvent.click(await screen.findByRole('link', { name: 'Definições' }));
    const settings = await screen.findByRole('heading', { level: 1, name: 'Definições' });
    await waitFor(() => {
      expect(settings).toHaveFocus();
    });
    expect(document.title).toBe('Definições · Ponte');
    await userEvent.click(screen.getByRole('link', { name: 'Sobre o Ponte' }));
    const about = await screen.findByRole('heading', { level: 1, name: 'Sobre' });
    await waitFor(() => {
      expect(about).toHaveFocus();
    });
  });

  it.each(['/nada', '/words/nada', '/grammar/nada'])(
    'mostra uma página própria em %s, com a navegação',
    async (path) => {
      await renderApp(path);
      expect(await screen.findByText('Esta página não existe')).toBeVisible();
      expect(screen.getByRole('navigation', { name: 'Navegação principal' })).toBeVisible();
    },
  );
});
