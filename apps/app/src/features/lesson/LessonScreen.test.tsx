import { screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it } from 'vitest';
import { renderApp } from '../../test/renderApp.tsx';

const click = (role: 'button' | 'link' | 'radio', name: string | RegExp) =>
  userEvent.click(screen.getByRole(role, { name }));

async function openLesson() {
  const app = await renderApp('/lesson');
  await screen.findByRole('heading', { level: 1, name: 'Escolhe o artigo certo.' });
  return app;
}
async function choose(option: string) {
  await click('radio', option);
  await click('button', 'Verificar');
}
async function write(text: string) {
  await userEvent.type(screen.getByRole('textbox', { name: 'A tua resposta' }), text);
  await click('button', 'Verificar');
}
/** Tudo o que «Reportar erro» envia. */
const reportParams = () => {
  const { href } = screen.getByRole<HTMLAnchorElement>('link', { name: 'Reportar erro' });
  return Object.fromEntries(new URL(href).searchParams);
};

describe('lição de exemplo', () => {
  it('tudo certo: explica, avança e resume sem erros', async () => {
    await openLesson();
    expect(screen.queryByRole('navigation')).toBeNull();
    expect(screen.getByRole('button', { name: 'Verificar' })).toBeDisabled();
    await choose('un');
    expect(screen.getByText('Certo.')).toBeVisible();
    expect(screen.queryByText('Resposta certa:')).toBeNull();

    await click('button', 'Continuar');
    const title = screen.getByRole('heading', { level: 1, name: 'Escreve em romeno.' });
    expect(title).toHaveFocus();
    await write('am un frate și o soră');
    expect(screen.getByText('Certo.')).toBeVisible();

    await click('button', 'Continuar');
    expect(screen.getByRole('heading', { level: 1, name: 'Lição terminada' })).toHaveFocus();
    expect(screen.getByText('2 de 2 certas')).toBeVisible();
    expect(screen.queryByText('Para rever')).toBeNull();
  });

  it('errado: só o artigo leva marca e o erro fica para rever', async () => {
    const { container } = await openLesson();
    await choose('o');
    expect(screen.getByText('Ainda não.')).toBeVisible();
    const answer = screen.getByText('Resposta certa:').nextElementSibling;
    expect(answer).toHaveTextContent('un frate');
    expect(answer).toHaveAttribute('lang', 'ro');
    const marked = [...(answer?.querySelectorAll('.text-mark') ?? [])];
    expect(marked.map((mark) => mark.textContent)).toEqual(['un']);
    expect(reportParams()).toEqual({
      template: 'erro-conteudo.yml',
      title: '[Conteúdo] demo.ex.001',
      item: 'demo.ex.001',
      texto: '___ frate\num irmão\nun / o',
    });

    await click('button', 'Continuar');
    await write('Am o frate');
    expect(screen.getByText('Ainda não.')).toBeVisible();
    expect(reportParams().texto).not.toContain('Am o frate');
    await click('button', 'Continuar');
    expect(screen.getByText('0 de 2 certas')).toBeVisible();
    expect(container.querySelectorAll('main li')).toHaveLength(2);
  });

  it('quase: mostra a palavra em que faltam sinais e sublinha-a na resposta', async () => {
    await openLesson();
    await choose('un');
    await click('button', 'Continuar');
    await write('Am un frate si o soră.');
    expect(screen.getByText('Quase certo.')).toBeVisible();
    expect(screen.getByText('Faltam sinais nesta palavra:')).toBeVisible();
    expect(screen.getByText('si', { selector: '.underline' })).toBeVisible();
    await click('button', 'Continuar');
    expect(screen.getByText('1 de 2 certas')).toBeVisible();
    expect(screen.getByText('1 quase certa')).toBeVisible();
    expect(screen.getByRole('img', { name: 'Quase certo.' })).toBeVisible();

    await click('button', 'Repetir a lição');
    expect(
      screen.getByRole('heading', { level: 1, name: 'Escolhe o artigo certo.' }),
    ).toHaveFocus();
    expect(screen.getByRole('progressbar')).toHaveAttribute('aria-valuetext', '0 de 2');
  });

  it('na escolha, Enter verifica', async () => {
    await openLesson();
    screen.getByRole('radio', { name: 'un' }).focus();
    await userEvent.keyboard('{Enter}');
    expect(screen.queryByText('Certo.')).toBeNull();
    await userEvent.keyboard(' {Enter}');
    expect(screen.getByText('Certo.')).toBeVisible();
  });

  it('fecha logo se ainda não houver respostas', async () => {
    const { router } = await openLesson();
    await click('link', 'Fechar a lição');
    await waitFor(() => {
      expect(router.state.location.pathname).toBe('/');
    });
    expect(screen.queryByRole('alertdialog')).toBeNull();
  });

  it('com respostas, pergunta antes de fechar', async () => {
    const { router } = await openLesson();
    await choose('un');
    await click('link', 'Fechar a lição');
    expect(await screen.findByRole('alertdialog', { name: 'Sair da lição?' })).toBeVisible();
    await click('button', 'Continuar a lição');
    await waitFor(() => {
      expect(screen.queryByRole('alertdialog')).toBeNull();
    });
    expect(screen.getByText('Certo.')).toBeVisible();

    await click('link', 'Fechar a lição');
    await screen.findByRole('alertdialog');
    await click('button', 'Sair');
    await waitFor(() => {
      expect(router.state.location.pathname).toBe('/');
    });
  });
});
