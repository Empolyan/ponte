import { act, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { readProgress } from '@ponte/core';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { createMemoryStorage } from '../../storage/memoryStorage.ts';
import type { StorageAdapter } from '../../storage/storageAdapter.ts';
import { installSpeech, removeSpeech } from '../../test/fakeSpeech.ts';
import { choose, heading, press, renderLesson } from '../../test/renderLesson.tsx';
import { testUnit } from '../../test/unit.ts';

const PROGRESS = 'progress:ro-pt-pt';
const SESSION = 'session:ro-pt-pt:t-u01.l1';

beforeEach(() => {
  installSpeech();
});
afterEach(removeSpeech);

const answer = async (option: string) => {
  await choose(option);
  await press('Verificar');
};
const saved = async (storage: StorageAdapter) => {
  const read = readProgress(await storage.read(PROGRESS));
  if (read.status !== 'ok') throw new Error(read.status);
  return read.progress;
};
const returnToTab = () =>
  act(async () => {
    document.dispatchEvent(new Event('visibilitychange'));
    await new Promise((resolve) => setTimeout(resolve, 10));
  });

describe('toque duplo', () => {
  // O relógio dos eventos só anda quando o teste manda: um computador lento não afasta os toques.
  let now = 1000;
  beforeEach(() => {
    vi.spyOn(Event.prototype, 'timeStamp', 'get').mockImplementation(() => now);
  });
  afterEach(() => {
    vi.restoreAllMocks();
  });
  const touch = (name: string) =>
    userEvent.pointer({ keys: '[TouchA]', target: screen.getByRole('button', { name }) });
  const words = (id: string, item: string) => ({ id, type: 'vocab', items: [item] });

  it('em «Verificar» não salta a correção', async () => {
    await renderLesson(testUnit('multipleChoice', 'chooseForm'));
    await choose('Adeus!');
    await touch('Verificar');
    // «Continuar» aparece no sítio onde estava «Verificar»: é lá que cai o segundo toque.
    await touch('Continuar');
    expect(screen.getByText('Ainda não.')).toBeVisible();
    await press('Continuar');
    expect(screen.queryByText('Ainda não.')).toBeNull();
  });

  it('um segundo toque com tempo para ler continua', async () => {
    await renderLesson(testUnit('multipleChoice', 'chooseForm'));
    await choose('Adeus!');
    await touch('Verificar');
    now += 400;
    await touch('Continuar');
    expect(screen.queryByText('Ainda não.')).toBeNull();
  });

  it('em «Continuar» não salta o passo seguinte', async () => {
    await renderLesson(
      testUnit(words('s.1', 't-u01.v.frate'), words('s.2', 't-u01.v.sora'), 'chooseForm'),
    );
    await touch('Continuar');
    await touch('Continuar');
    expect(screen.getByRole('heading', { name: 'soră' })).toBeVisible();
  });

  it('no último passo não sai do resumo', async () => {
    const { router } = await renderLesson(testUnit('multipleChoice'));
    await answer('Olá!');
    // O tempo de ler o resultado.
    now += 1000;
    const main = within(screen.getByRole('main'));
    const next = () => main.getByRole('link', { name: 'Voltar ao início' });
    await touch('Continuar');
    await userEvent.pointer({ keys: '[TouchA]', target: next() });
    expect(heading('Lição terminada')).toBeVisible();
    expect(router.state.location.pathname).toBe('/run');
    await userEvent.click(next());
    await waitFor(() => {
      expect(router.state.location.pathname).toBe('/');
    });
  });
});

describe('passos de conteúdo', () => {
  it('palavras, gramática, diálogo e dica, com «Reportar erro» em todos', async () => {
    await renderLesson(
      testUnit(
        { id: 's.v', type: 'vocab', items: ['t-u01.v.frate', 't-u01.v.sora'] },
        { id: 's.g', type: 'grammar', note: 't-u01.g.un-o' },
        { id: 's.d', type: 'dialogue', dialogue: 't-u01.d.a' },
        { id: 's.t', type: 'tip', title: 'Um som', body: 'Lê [[frate]] assim.' },
      ),
    );
    const report = () =>
      new URL(screen.getByRole<HTMLAnchorElement>('link', { name: 'Reportar erro' }).href)
        .searchParams;

    expect(heading('2 palavras novas')).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: 'soră' })).toHaveAttribute('lang', 'ro');
    expect(screen.getByText('Tenho irmã.')).toHaveAttribute('lang', 'pt-PT');
    expect(screen.getAllByText('Uso.')).toHaveLength(2);
    // Cada botão diz o que lê, na língua certa, sem mudar o que se vê.
    for (const name of ['Ouvir soră', 'Ouvir devagar soră', 'Ouvir Am soră.']) {
      const button = screen.getByRole('button', { name });
      expect(within(button).getByText(/soră/)).toHaveAttribute('lang', 'ro');
      expect(within(button).getByText(/soră/)).toHaveClass('sr-only');
    }
    expect(report().get('item')).toBe('s.v');
    expect(report().get('texto')).toContain('t-u01.v.sora: soră = irmã');

    await press('Continuar');
    expect(heading(/Um e uma/)).toHaveFocus();
    expect(report().get('item')).toBe('s.g');
    // O essencial à vista; a explicação toda, só para quem a quiser.
    for (const text of ['Dois artigos.', 'um irmão', 'É masculino.']) {
      expect(screen.getByText(text)).toBeVisible();
    }
    expect(screen.getByText('Assim.')).not.toBeVisible();
    expect(screen.getByText('Igual.')).not.toBeVisible();
    await userEvent.click(screen.getByText('Ver a explicação completa'));
    expect(screen.getByText('Assim.')).toBeVisible();
    expect(screen.getByText('Igual.')).toBeVisible();

    await press('Continuar');
    expect(screen.getByText('Olá, Ana!')).toBeVisible();
    await press('Esconder a tradução');
    expect(screen.queryByText('Olá, Ana!')).toBeNull();
    expect(screen.getByText('Bună, Ana!', { ignore: '.sr-only' })).toBeVisible();
    // Cada linha diz ao leitor de ecrã que frase lê.
    const [, second] = screen.getAllByRole('listitem');
    expect(
      within(second as HTMLElement).getByRole('button', { name: 'Ouvir Bună, Ana!' }),
    ).toBeVisible();
    expect(screen.getByRole('button', { name: 'Ouvir Na rua' })).toBeVisible();

    await press('Continuar');
    expect(heading('Um som')).toBeInTheDocument();
    expect(report().get('texto')).toContain('Um som');
    await press('Continuar');
    expect(heading('Lição terminada')).toHaveFocus();
    expect(screen.getByText('Desta vez não respondeste a nenhum exercício.')).toBeVisible();
  });
});

describe('guardar e retomar', () => {
  it('o que se escreveu e não se verificou continua lá ao recarregar', async () => {
    const storage = createMemoryStorage();
    const unit = testUnit('fillBlanks', 'toTarget');
    const box = (name: string | RegExp) => screen.getByRole('textbox', { name });
    const first = await renderLesson(unit, { storage });
    await userEvent.type(box(/^1\.ª/), 'Bună');
    first.unmount();

    const second = await renderLesson(unit, { storage });
    expect(box(/^1\.ª/)).toHaveValue('Bună');
    expect(box(/^2\.ª/)).toHaveValue('');
    await userEvent.type(box(/^2\.ª/), 'xyz{Enter}');
    expect(sessionStorage).toHaveLength(0);
    await press('Continuar');
    await userEvent.type(box('A tua resposta'), 'Am un');
    second.unmount();

    await renderLesson(unit, { storage });
    expect(box('A tua resposta')).toHaveValue('Am un');
    await press('Não sei');
    expect(sessionStorage).toHaveLength(0);
    await press('Continuar');
    // O exercício falhado volta no fim, vazio.
    expect(box(/^1\.ª/)).toHaveValue('');
  });

  it('sem poder guardar o rascunho, escreve-se na mesma', async () => {
    const blocked = vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
      throw new DOMException('blocked', 'SecurityError');
    });
    await renderLesson(testUnit('toTarget'));
    await userEvent.type(screen.getByRole('textbox'), 'Am un frate și o soră{Enter}');
    expect(screen.getByText('Certo.', { selector: '[role="status"] *' })).toBeVisible();
    blocked.mockRestore();
  });

  it('guarda cada resposta e retoma no passo seguinte', async () => {
    const storage = createMemoryStorage();
    const unit = testUnit('chooseForm', 'multipleChoice');
    const first = await renderLesson(unit, { storage });
    await answer('un');
    await waitFor(async () => {
      expect(await storage.read(SESSION)).toMatchObject({ log: [{ outcome: 'correct' }] });
    });
    expect((await saved(storage)).answers['t-u01.v.frate']).toHaveLength(1);
    first.unmount();

    await renderLesson(unit, { storage });
    expect(heading('Escolhe a resposta certa.')).toBeInTheDocument();
    expect(screen.getByText('Continuas onde ficaste.')).toBeVisible();
    expect(screen.getByRole('progressbar')).toHaveAttribute('aria-valuetext', '1 de 2');
    await answer('Olá!');
    await press('Continuar');
    expect(screen.getByText('2 de 2 certas à primeira')).toBeVisible();
    expect(await screen.findByText(/ficou guardado/)).toBeVisible();
    const lesson = (await saved(storage)).lessons['t-u01.l1'];
    expect(lesson).toMatchObject({ runs: 1, bestScore: 1 });
    expect(lesson?.doneAt).not.toBeNull();
  });

  it('se o conteúdo mudou, recomeça e explica, sem perder o que já se fez', async () => {
    const storage = createMemoryStorage();
    const first = await renderLesson(testUnit('chooseForm', 'multipleChoice'), { storage });
    await answer('un');
    first.unmount();
    await renderLesson(testUnit('chooseForm', 'toTarget'), { storage });
    expect(screen.getByText(/Esta lição foi corrigida/)).toBeVisible();
    expect(heading('Escolhe a forma certa.')).toBeInTheDocument();
    await answer('un');
    await waitFor(async () => {
      expect((await saved(storage)).answers['t-u01.v.frate']).toHaveLength(2);
    });
  });

  it('os errados voltam no fim e o resumo diz o que rever', async () => {
    await renderLesson(testUnit('chooseForm', 'multipleChoice'));
    await answer('o');
    expect(screen.getByText('1 de 2')).toBeVisible();
    await press('Continuar');
    await answer('Olá!');
    await press('Continuar');
    // A conta não cresce: o que falhou volta à parte.
    expect(screen.getByText('A rever o que falhou')).toBeVisible();
    expect(screen.queryByText(/^\d+ de \d+$/)).toBeNull();
    expect(screen.getByRole('progressbar')).toHaveAttribute(
      'aria-valuetext',
      'A rever o que falhou',
    );
    await answer('un');
    await press('Continuar');
    expect(screen.getByText('1 de 2 certas à primeira')).toBeVisible();
    expect(screen.getByText('un frate').closest('[lang]')).toHaveAttribute('lang', 'ro');
    expect(screen.getByText('Acertaste quando voltou.')).toBeVisible();

    await press('Repetir a lição');
    expect(heading('Escolhe a forma certa.')).toHaveFocus();
    expect(screen.getByRole('progressbar')).toHaveAttribute('aria-valuetext', '0 de 2');
  });

  it('com dois separadores, o que ficou para trás segue o outro e nada se perde', async () => {
    const storage = createMemoryStorage();
    const unit = testUnit('chooseForm', 'multipleChoice', 'toTarget');
    const old = await renderLesson(unit, { storage });
    await answer('un');
    await press('Continuar');
    const container = within(old.container);

    // Outro separador retoma a mesma lição e responde primeiro.
    const other = await renderLesson(unit, { storage });
    const there = within(other.container);
    await userEvent.click(there.getByRole('radio', { name: 'Olá!' }));
    await userEvent.click(there.getByRole('button', { name: 'Verificar' }));

    // Responder aqui já não conta duas vezes: passa ao sítio onde o outro ficou.
    await userEvent.click(container.getByRole('radio', { name: 'Adeus!' }));
    await userEvent.click(container.getByRole('button', { name: 'Verificar' }));
    expect(await container.findByText(/Avançaste nesta lição noutro separador/)).toBeVisible();
    expect(container.getByRole('heading', { level: 1 })).toHaveTextContent('Escreve em romeno.');
    expect((await saved(storage)).answers['t-u01.v.frate']?.map(([, code]) => code)).toEqual([
      3, 3,
    ]);
  });

  it('ao voltar ao separador, vê que a lição já acabou no outro', async () => {
    const storage = createMemoryStorage();
    const unit = testUnit('chooseForm', 'multipleChoice');
    const old = await renderLesson(unit, { storage });
    await answer('un');
    await press('Continuar');
    const other = within((await renderLesson(unit, { storage })).container);
    await userEvent.click(other.getByRole('radio', { name: 'Olá!' }));
    await userEvent.click(other.getByRole('button', { name: 'Verificar' }));
    await userEvent.click(other.getByRole('button', { name: 'Continuar' }));
    await returnToTab();
    expect(
      await within(old.container).findByText('Acabaste esta lição noutro separador.'),
    ).toBeVisible();
  });
});

describe('teste da unidade', () => {
  const run = async (isRight: boolean) => {
    expect(heading('Teste da unidade')).toBeInTheDocument();
    expect(screen.getByText('5 perguntas.')).toBeVisible();
    expect(screen.getByText(/Passa-se com 70\s?%/)).toBeVisible();
    expect(screen.getByText(/Os erros não trancam nada/)).toBeVisible();
    await press('Começar o teste');
    await answer(isRight ? 'Olá!' : 'Adeus!');
    await press('Continuar');
    await answer(isRight ? 'un' : 'o');
    await press('Continuar');
    for (let i = 0; i < 2; i++) {
      await press('Não sei');
      await press('Continuar');
    }
    for (const piece of ['am', 'un', 'frate']) {
      await userEvent.click(
        within(screen.getByRole('group', { name: 'Palavras disponíveis' })).getByRole('button', {
          name: piece,
        }),
      );
    }
    await press('Verificar');
    await press('Continuar');
  };

  it('não passar não tranca nada e deixa repetir', async () => {
    const { storage } = await renderLesson(testUnit('chooseForm'), { lessonId: 't-u01.test' });
    await run(false);
    expect(heading('Ainda não foi desta')).toBeInTheDocument();
    expect(screen.getByText(/20\s?%.*70\s?%.*o percurso continua aberto/)).toBeVisible();
    expect((await saved(storage)).lessons['t-u01.test']).toMatchObject({ runs: 1, doneAt: null });
    await press('Repetir o teste');
    expect(heading('Escolhe a resposta certa.')).toBeInTheDocument();
  });
});

describe('quando não dá para guardar', () => {
  const broken: StorageAdapter = {
    ...createMemoryStorage(),
    update: () => Promise.reject(new Error('full')),
  };

  it('avisa uma vez, deixa estudar e pergunta antes de sair', async () => {
    const { router } = await renderLesson(testUnit('chooseForm', 'multipleChoice', 'toTarget'), {
      storage: broken,
    });
    await answer('un');
    expect(await screen.findByText(/Não é possível guardar o progresso/)).toBeVisible();
    await press('Percebi');
    await press('Continuar');
    await answer('Olá!');
    await press('Continuar');
    expect(screen.queryByText(/Não é possível guardar o progresso/)).toBeNull();

    await userEvent.click(screen.getByRole('link', { name: 'Fechar a lição' }));
    expect(await screen.findByRole('alertdialog', { name: 'Sair da lição?' })).toBeVisible();
    await press('Continuar a lição');
    await waitFor(() => {
      expect(screen.queryByRole('alertdialog')).toBeNull();
    });
    await userEvent.click(screen.getByRole('link', { name: 'Fechar a lição' }));
    await screen.findByRole('alertdialog');
    await press('Sair');
    await waitFor(() => {
      expect(router.state.location.pathname).toBe('/');
    });
  });

  it('com o progresso guardado, sai logo', async () => {
    const { router } = await renderLesson(testUnit('chooseForm', 'multipleChoice'));
    await answer('un');
    await userEvent.click(screen.getByRole('link', { name: 'Fechar a lição' }));
    await waitFor(() => {
      expect(router.state.location.pathname).toBe('/');
    });
  });

  it.each([
    ['de uma versão mais recente', { version: 99, novo: true }, /versão mais recente/],
    ['estragado', { version: 1, lessons: 'x' }, /Não conseguimos ler/],
  ])('progresso %s: não grava por cima até a pessoa decidir', async (_, old, message) => {
    const storage = createMemoryStorage({ [PROGRESS]: old });
    await renderLesson(testUnit('chooseForm', 'multipleChoice'), { storage });
    expect(screen.getByText(message)).toBeVisible();
    await answer('un');
    expect(await storage.read(PROGRESS)).toBe(old);
    expect(await storage.read(SESSION)).toBeUndefined();

    await press('Começar do zero');
    await waitFor(async () => {
      expect((await saved(storage)).answers['t-u01.v.frate']).toHaveLength(1);
    });
    expect(screen.queryByText(message)).toBeNull();
  });
});
