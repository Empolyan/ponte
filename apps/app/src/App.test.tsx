import course from '@ponte/content/courses/ro/pt-PT/course.json';
import { dayOf } from '@ponte/core';
import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { handleBackButton } from './features/native/backButton.ts';
import { localTimeZone } from './features/progress/progressStore.ts';
import { makeUnit } from './test/course.ts';
import { failedTest, lessonsDone, progressWith, storageWith, WHOLE_UNIT } from './test/progress.ts';
import { renderApp } from './test/renderApp.tsx';

const path = () => screen.getByRole('heading', { name: 'Percurso do A1' }).parentElement;
const lessonLinks = () =>
  within(path() ?? document.body)
    .getAllByRole('link')
    .map((link) => link.getAttribute('href')?.split('.').pop());

describe('Início', () => {
  it('no primeiro dia, só a primeira lição está aberta', async () => {
    await renderApp('/', undefined, { units: [makeUnit(1)], plannedUnits: 3 });
    const title = await screen.findByRole('heading', { level: 1, name: 'Titlu 1' });
    expect(title).toHaveAttribute('lang', 'ro');
    expect(screen.getByText(/^Romeno · A1$/i)).toBeVisible();
    expect(screen.getByText('Lição 1 de 4 · 5 min')).toBeVisible();
    expect(screen.getByText('Hoje: 0 de 15 min')).toBeVisible();
    expect(screen.getByRole('link', { name: 'Começar' })).toHaveAttribute(
      'href',
      '/lesson/t-u01.l1',
    );
    expect(lessonLinks()).toEqual(['l1']);
    expect(
      within(path() ?? document.body).getAllByRole('img', { name: 'ainda fechada' }),
    ).toHaveLength(5);
    expect(path()).toHaveTextContent('Mais 2 unidades em preparação');
    const later = screen.getByRole('heading', { name: 'Em preparação' }).parentElement;
    expect(later).toHaveTextContent('A2Vida quotidiana');
  });

  it('o curso verdadeiro abre na primeira unidade e diz quantas faltam', async () => {
    await renderApp('/');
    expect(await screen.findByRole('link', { name: 'Começar' })).toHaveAttribute(
      'href',
      '/lesson/a1-u01.l1',
    );
    expect(lessonLinks()).toEqual(['l1']);
    const [level] = course.levels;
    const rows = within(path() ?? document.body).getAllByRole('listitem');
    const units = rows.filter((row) => row.parentElement === rows[0]?.parentElement);
    const missing = (level?.plannedUnits ?? 0) - (level?.units.length ?? 0);
    expect(units).toHaveLength((level?.units.length ?? 0) + (missing > 0 ? 1 : 0));
    if (missing > 0) expect(units.at(-1)).toHaveTextContent(String(missing));
  });

  it('com progresso, abre a lição seguinte e conta os dias e os minutos de hoje', async () => {
    const today = dayOf(Date.now(), localTimeZone());
    const progress = progressWith(['l1'], { seconds: { [today]: 360 } });
    await renderApp('/', storageWith(progress));
    expect(await screen.findByRole('link', { name: 'Continuar' })).toHaveAttribute(
      'href',
      '/lesson/a1-u01.l2',
    );
    expect(lessonLinks()).toEqual(['l1', 'l2']);
    expect(screen.getByText(/1 dia de estudo/)).toBeVisible();
    expect(screen.getByText('Hoje: 6 de 15 min')).toBeVisible();
  });

  it('com o teste por passar e mais nada para fazer, é ele o destaque', async () => {
    const progress = progressWith([], lessonsDone('t-u01'));
    progress.lessons['t-u01.test'] = failedTest;
    await renderApp('/', storageWith(progress), { units: [makeUnit(1)] });
    expect(await screen.findByRole('link', { name: 'Repetir o teste' })).toHaveAttribute(
      'href',
      '/lesson/t-u01.test',
    );
    expect(screen.getByText(/é 60\s?%, e passa-se com 70\s?%/)).toBeVisible();
  });

  it('com tudo o que há feito, diz que a unidade seguinte está em preparação', async () => {
    const progress = progressWith([], lessonsDone('t-u01'));
    await renderApp('/', storageWith(progress), { units: [makeUnit(1)] });
    expect(await screen.findByText(/Chegaste ao fim da unidade 1/)).toBeVisible();
    expect(lessonLinks()).toEqual(WHOLE_UNIT);
  });
});

describe('Rever', () => {
  it('a revisão da unidade abre depois das lições', async () => {
    const { unmount } = await renderApp('/review');
    expect(await screen.findByText('Abre quando acabares as 4 lições da unidade.')).toBeVisible();
    expect(screen.queryByRole('link', { name: 'Começar' })).toBeNull();
    unmount();
    await renderApp('/review', storageWith(progressWith(['l1', 'l2', 'l3', 'l4'])));
    expect(await screen.findByRole('link', { name: 'Começar' })).toHaveAttribute(
      'href',
      '/lesson/a1-u01.rev',
    );
  });
});

describe('Progresso', () => {
  it('mostra só números verdadeiros', async () => {
    const today = dayOf(Date.now(), localTimeZone());
    const progress = progressWith(['l1', 'l2', 'rev', 'test'], {
      seconds: { '2025-01-01': 3600, [today]: 120 },
      exercises: { total: 8, right: 6 },
      answers: {
        'a1-u01.v.buna': [
          [1000, 3],
          [2000, 1],
        ],
        'a1-u01.v.pa': [[1000, 2]],
        'a1-u01.g.letras': [[1000, 3]],
      },
    });
    await renderApp('/progress', storageWith(progress));
    const stat = async (name: string) => (await screen.findByText(name)).nextElementSibling;
    expect(await stat('Tempo total')).toHaveTextContent('1 h 2 min');
    expect(await stat('Lições feitas')).toHaveTextContent('2');
    expect(await stat('Palavras treinadas')).toHaveTextContent('2');
    expect(await stat('Respostas certas à primeira')).toHaveTextContent(/75\s?%/);
  });
});

describe('navegação', () => {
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

  it.each(['/nada', '/words/nada', '/grammar/nada', '/lesson/a1-u01.nada'])(
    'mostra uma página própria em %s, com a navegação',
    async (address) => {
      await renderApp(address);
      expect(await screen.findByText('Esta página não existe')).toBeVisible();
      expect(screen.getByRole('navigation', { name: 'Navegação principal' })).toBeVisible();
    },
  );

  it.each(['/', '/review'])(
    'depois de sair de uma lição, «Voltar» vai para o ecrã anterior a ela (%s)',
    async (origin) => {
      const done = progressWith(['l1', 'l2', 'l3', 'l4']);
      const { router } = await renderApp(origin, storageWith(done));
      await userEvent.click(await screen.findByRole('link', { name: /^(Começar|Continuar)$/ }));
      await userEvent.click(await screen.findByRole('link', { name: 'Fechar a revisão' }));
      await screen.findByRole('navigation', { name: 'Navegação principal' });
      expect(router.state.location.pathname).toBe('/');
      // No APK, o Início fecha a app em vez de voltar à lição.
      const exit = vi.fn();
      handleBackButton(router, exit);
      expect(exit).toHaveBeenCalledOnce();

      router.history.back();
      await waitFor(() => {
        expect(router.state.location.pathname).toBe(origin);
      });
      expect(router.history.canGoBack()).toBe(false);
    },
  );

  it('uma lição da app abre, guarda e retoma', async () => {
    const { storage, unmount } = await renderApp('/lesson/a1-u01.l1');
    await screen.findByRole('heading', { level: 1, name: '2 palavras novas' });
    await userEvent.click(screen.getByRole('button', { name: 'Continuar' }));
    unmount();
    await renderApp('/', storage);
    await userEvent.click(await screen.findByRole('link', { name: 'Retomar' }));
    expect(
      await screen.findByRole('heading', { level: 1, name: 'Escolhe a resposta certa.' }),
    ).toBeVisible();
  });
});
