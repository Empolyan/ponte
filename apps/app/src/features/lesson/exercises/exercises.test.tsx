import { act, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import {
  FakeSynth,
  installRecognition,
  installSpeech,
  removeSpeech,
} from '../../../test/fakeSpeech.ts';
import { choose, heading, press, renderLesson } from '../../../test/renderLesson.tsx';
import { samples, testUnit } from '../../../test/unit.ts';
import { createMemoryStorage } from '../../../storage/memoryStorage.ts';

let synth: FakeSynth;
beforeEach(() => {
  synth = installSpeech();
});
afterEach(removeSpeech);

const verdict = (text: string) => screen.getByText(text, { selector: '[role="status"] *' });
const type = (label: string | RegExp, text: string) =>
  userEvent.type(screen.getByRole('textbox', { name: label }), text);
const report = () => {
  const { href } = screen.getByRole<HTMLAnchorElement>('link', { name: 'Reportar erro' });
  return Object.fromEntries(new URL(href).searchParams);
};

describe('escolha', () => {
  it('certo e errado, com a língua certa em cada lado', async () => {
    await renderLesson(testUnit('multipleChoice'));
    expect(heading('Escolhe a resposta certa.')).toBeInTheDocument();
    expect(screen.getByText('Bună!').closest('[lang]')).toHaveAttribute('lang', 'ro');
    expect(screen.getByText('Olá!')).toHaveAttribute('lang', 'pt-PT');
    expect(screen.getByRole('button', { name: 'Verificar' })).toBeDisabled();
    await choose('Adeus!');
    await press('Verificar');
    expect(verdict('Ainda não.')).toBeVisible();
    expect(screen.getByRole('radio', { name: 'Adeus! errada' })).toBeChecked();
    // Volta no fim da lição.
    await press('Continuar');
    expect(screen.getByText('A rever o que falhou')).toBeVisible();
    await choose('Olá!');
    await press('Verificar');
    expect(verdict('Certo.')).toBeVisible();
    expect(screen.queryByText('Resposta certa:')).toBeNull();
    expect(screen.getByRole('button', { name: 'Continuar' })).toHaveFocus();
  });

  it('escolher a forma: só a palavra escolhida leva marca, e Enter verifica', async () => {
    await renderLesson(testUnit('chooseForm'));
    screen.getByRole('radio', { name: 'o' }).focus();
    await userEvent.keyboard('{Enter}');
    expect(screen.queryByText('Ainda não.')).toBeNull();
    await userEvent.keyboard(' {Enter}');
    expect(verdict('Ainda não.')).toBeVisible();
    const answer = screen.getByText('Resposta certa:').nextElementSibling;
    expect(answer).toHaveTextContent('un frate');
    expect(answer).toHaveAttribute('lang', 'ro');
    const marked = [...(answer?.querySelectorAll('.text-mark') ?? [])];
    expect(marked.map((mark) => mark.textContent)).toEqual(['un']);
    expect(report()).toMatchObject({
      template: 'erro-conteudo.yml',
      title: '[Conteúdo] t-u01.ex.form',
      item: 't-u01.ex.form',
      texto: expect.stringContaining('___ frate\num irmão') as string,
    });
  });
});

describe('tradução', () => {
  it('para romeno: certo sem maiúsculas nem ponto', async () => {
    await renderLesson(testUnit('toTarget'));
    expect(heading('Escreve em romeno.')).toBeInTheDocument();
    expect(screen.getByRole('toolbar', { name: 'Letras especiais' })).toBeInTheDocument();
    expect(screen.getByRole('textbox')).toHaveAttribute('enterkeyhint', 'done');
    await type('A tua resposta', 'am un frate și o soră{Enter}');
    expect(verdict('Certo.')).toBeVisible();
  });

  it('para romeno: no quase, diz que sinal falta e onde, e não envia a resposta', async () => {
    await renderLesson(testUnit('toTarget'));
    await type('A tua resposta', 'Am un frate si o soră{Enter}');
    expect(verdict('Quase certo.')).toBeVisible();
    expect(screen.getByText(/^Falta a vírgula/)).toHaveTextContent('por baixo do «s»: «ș».');
    expect(screen.getByText('si', { selector: '.underline' })).toBeVisible();
    expect(report().texto).not.toContain('frate si o');
  });

  it('para romeno: errado mostra a resposta e a explicação', async () => {
    await renderLesson(testUnit('toTarget'));
    await type('A tua resposta', 'Am o frate{Enter}');
    expect(verdict('Ainda não.')).toBeVisible();
    expect(screen.getByText('Am un frate și o soră.')).toBeVisible();
    expect(screen.getByText(/é assim/)).toBeVisible();
  });

  it('para português: sem teclas romenas, e explica o acento em falta', async () => {
    await renderLesson(testUnit('toSource'));
    expect(heading('Escreve em português.')).toBeInTheDocument();
    expect(screen.queryByRole('toolbar')).toBeNull();
    expect(screen.getByRole('textbox')).toHaveAttribute('lang', 'pt-PT');
    await type('A tua resposta', 'tenho uma irma{Enter}');
    expect(verdict('Quase certo.')).toBeVisible();
    expect(screen.getByText(/^Falta o til/)).toHaveTextContent('no «a»: «ã».');
    expect(screen.getByText('Tenho uma irmã.')).toHaveAttribute('lang', 'pt-PT');
  });

  it('«Não sei» mostra a resposta', async () => {
    await renderLesson(testUnit('toTarget'));
    await press('Não sei');
    expect(verdict('Ainda não.')).toBeVisible();
    expect(screen.getByText('Sem resposta.')).toBeVisible();
  });
});

describe('onde está o erro', () => {
  /** A zona que o leitor de ecrã anuncia. */
  const result = () => {
    const area = verdict('Ainda não.').closest<HTMLElement>('[role="status"]');
    if (!area) throw new Error('Missing result');
    return area;
  };
  const marked = () => [...document.querySelectorAll('mark')].map((mark) => mark.textContent);

  it('destaca na resposta certa só a palavra que falhou, e di-lo ao leitor de ecrã', async () => {
    await renderLesson(testUnit('toTarget'));
    // «si» só tem um sinal em falta: não é uma palavra trocada.
    await type('A tua resposta', 'am un frate si un soră{Enter}');
    expect(marked()).toEqual(['o']);
    const answer = document.querySelector('mark')?.closest('p');
    expect(answer).toHaveTextContent('Am un frate și o soră.');
    expect(answer).toHaveAttribute('lang', 'ro');
    const status = result();
    expect(status).toHaveTextContent('Resposta certa:Am un frate și o soră.Repara em: o.');
    expect(within(status).getByText('o', { selector: '[lang="ro"]' })).toBeInTheDocument();
  });

  it('uma palavra que falhou duas vezes diz-se uma vez', async () => {
    const unit = testUnit('toTarget');
    const answers = ['Radu se grăbește și nu se piaptănă.'];
    const exercises = unit.exercises.map((exercise) =>
      exercise.id === samples.toTarget.id ? { ...samples.toTarget, answers } : exercise,
    );
    await renderLesson({ ...unit, exercises });
    await type('A tua resposta', 'radu grăbește și nu piaptănă{Enter}');
    expect(marked()).toEqual(['se', 'se']);
    expect(result()).toHaveTextContent('Repara em: se.');
  });

  it('serve ao português, com as palavras seguidas num só destaque', async () => {
    await renderLesson(testUnit('toSource'));
    await type('A tua resposta', 'eu tenho irmã{Enter}');
    expect(marked()).toEqual(['uma']);
    expect(document.querySelector('mark')?.closest('[lang]')).toHaveAttribute('lang', 'pt-PT');
  });

  it('uma palavra a mais fica riscada no que a pessoa escreveu', async () => {
    await renderLesson(testUnit('toTarget'));
    await type('A tua resposta', 'am un frate mare, și o soră{Enter}');
    expect(marked()).toEqual([]);
    // A vírgula não faz parte da palavra.
    expect(screen.getByText('mare', { selector: 'del' })).toBeVisible();
    // Num ecrã baixo, o que a pessoa escreveu fica por cima do resultado, fora da vista.
    expect(within(result()).getByText(/^A mais/)).not.toHaveClass('sr-only');
    expect(result()).toHaveTextContent('A mais: mare.');
  });

  it('uma palavra fora do sítio diz que é a ordem', async () => {
    await renderLesson(testUnit('toTarget'));
    await type('A tua resposta', 'am frate un și o soră{Enter}');
    expect(marked()).toEqual(['un']);
    expect(screen.getByText('Atenção à ordem das palavras.')).toBeVisible();
  });

  it('quando quase nada coincide, ou sem resposta, não destaca nada', async () => {
    await renderLesson(testUnit('toTarget'));
    await type('A tua resposta', 'nu știu ce să scriu{Enter}');
    expect(verdict('Ainda não.')).toBeVisible();
    expect(marked()).toEqual([]);
    expect(screen.queryByText(/^Repara em/)).toBeNull();
    expect(screen.queryByText('Atenção à ordem das palavras.')).toBeNull();
  });

  it('no banco de palavras também', async () => {
    await renderLesson(testUnit('wordBank'));
    for (const piece of ['am', 'o', 'frate']) await press(piece);
    await press('Verificar');
    expect(marked()).toEqual(['un']);
  });

  it('nas lacunas com mais de uma palavra, na linha de cada uma', async () => {
    await renderLesson(testUnit('fillPhrases'));
    await type(/^1\.ª/, 'se dă jos');
    await type(/^2\.ª/, 'coborî');
    await type(/^3\.ª/, 'cobor{Enter}');
    expect(marked()).toEqual(['dau']);
    const [first] = within(
      screen.getByRole('list', { name: 'Resultado de cada resposta' }),
    ).getAllByRole('listitem');
    expect(first).toHaveTextContent('Repara em: dau.');
  });
});

describe('banco de palavras', () => {
  const bank = () => within(screen.getByRole('group', { name: 'Palavras disponíveis' }));
  const sentence = () => within(screen.getByRole('group', { name: 'A tua frase' }));
  const pick = async (...pieces: string[]) => {
    for (const name of pieces) await userEvent.click(bank().getByRole('button', { name }));
  };

  it('forma a frase por toque, tira peças e volta a pô-las', async () => {
    await renderLesson(testUnit('wordBank'));
    await pick('un', 'am');
    expect(bank().getByRole('button', { name: 'un' })).toHaveAttribute('aria-pressed', 'true');
    await userEvent.click(sentence().getByRole('button', { name: 'un' }));
    expect(bank().getByRole('button', { name: 'un' })).toHaveFocus();
    await pick('un', 'frate');
    expect(screen.getByText('am un frate')).toHaveAttribute('lang', 'ro');
    await press('Verificar');
    expect(verdict('Certo.')).toBeVisible();
  });

  it('errado, só com o teclado', async () => {
    await renderLesson(testUnit('wordBank'));
    bank().getByRole('button', { name: 'am' }).focus();
    await userEvent.keyboard('{Enter}');
    bank().getByRole('button', { name: 'o' }).focus();
    await userEvent.keyboard(' ');
    await press('Verificar');
    expect(verdict('Ainda não.')).toBeVisible();
    expect(screen.getByText('Am un frate.')).toBeVisible();
  });
});

describe('lacunas e conjugação', () => {
  it('cada lacuna tem o seu resultado, e as teclas escrevem no campo em uso', async () => {
    await renderLesson(testUnit('fillBlanks'));
    expect(screen.getByText('acaba em ă')).toHaveAttribute('lang', 'pt-PT');
    // Escreve-se na própria frase, e cada campo tem a sua ajuda.
    const first = screen.getByRole('textbox', { name: '1.ª palavra que falta' });
    expect(first.closest('p')).toHaveTextContent(/numesc Rita\.$/);
    expect(first).toHaveAttribute('lang', 'ro');
    expect(first).toHaveAccessibleDescription('acaba em ă');
    await type(/^1\.ª/, 'Buna{Enter}');
    // Falta uma: Enter passa para ela.
    const second = screen.getByRole('textbox', { name: /^2\.ª/ });
    expect(second).toHaveFocus();
    await userEvent.keyboard('M');
    await press('ă');
    expect(second).toHaveValue('Mă');
    await press('Verificar');
    expect(verdict('Quase certo.')).toBeVisible();
    const rows = within(screen.getByRole('list', { name: 'Resultado de cada resposta' }));
    const [firstRow, last] = rows.getAllByRole('listitem');
    expect(
      within(firstRow as HTMLElement).getByRole('img', { name: 'Quase certo.' }),
    ).toBeVisible();
    expect(firstRow).toHaveTextContent('A tua resposta: Buna');
    expect(within(last as HTMLElement).getByRole('img', { name: 'Certo.' })).toBeVisible();
    expect(screen.getByText(/^Falta o arco/)).toHaveTextContent('por cima do «a»: «ă».');
  });

  it('«Não sei» com várias lacunas corrige as que a pessoa escreveu', async () => {
    await renderLesson(testUnit('fillPhrases'));
    expect(screen.getByRole('button', { name: 'Não sei' })).toBeVisible();
    await type(/^1\.ª/, 'se dau jos');
    await type(/^3\.ª/, 'coboară');
    expect(screen.getByRole('button', { name: 'Verificar' })).toBeDisabled();
    await press('Não sei o resto');
    expect(verdict('Ainda não.')).toBeVisible();
    const rows = within(
      screen.getByRole('list', { name: 'Resultado de cada resposta' }),
    ).getAllByRole('listitem');
    expect(rows).toHaveLength(3);
    expect(within(rows[0] as HTMLElement).getByRole('img', { name: 'Certo.' })).toBeVisible();
    expect(rows[1]).toHaveTextContent('Sem resposta.');
    expect(rows[2]).toHaveTextContent('A tua resposta: coboară');
  });

  it('a tecla de Enter do telemóvel diz o que faz', async () => {
    await renderLesson(testUnit('fillPhrases'));
    const fields = screen.getAllByRole('textbox');
    for (const field of fields) expect(field).toHaveAttribute('enterkeyhint', 'next');
    await type(/^1\.ª/, 'a');
    await type(/^2\.ª/, 'b');
    // Só falta esta: a seguir, Enter verifica.
    expect(fields[2]).toHaveAttribute('enterkeyhint', 'done');
    expect(fields[0]).toHaveAttribute('enterkeyhint', 'next');
    await type(/^3\.ª/, 'c');
    for (const field of fields) expect(field).toHaveAttribute('enterkeyhint', 'done');
  });

  it('uma lacuna nunca muda de linha', async () => {
    await renderLesson(testUnit('fillPhrases'));
    const field = screen.getByRole('textbox', { name: /^1\.ª/ });
    await userEvent.click(field);
    await userEvent.paste('se dau\njos');
    expect(field).toHaveValue('se dau jos');
  });

  it('conjugação: certo e errado em cada forma', async () => {
    await renderLesson(testUnit('inflection'));
    expect(heading('Escreve a forma certa do presente.')).toBeInTheDocument();
    await type('eu', 'sunt');
    const [first, last] = screen.getAllByRole('textbox');
    expect(first).toHaveAttribute('enterkeyhint', 'next');
    expect(last).toHaveAttribute('enterkeyhint', 'done');
    await type('tu', 'este{Enter}');
    expect(verdict('Ainda não.')).toBeVisible();
    const rows = screen.getByRole('list', { name: 'Resultado de cada resposta' });
    expect(within(rows).getByRole('img', { name: 'Certo.' })).toBeVisible();
    expect(rows).toHaveTextContent('ești');
  });
});

describe('pares', () => {
  const pair = async (first: string, second: string) => {
    await press(first);
    await press(second);
  };

  it('certos, por qualquer ordem das colunas', async () => {
    await renderLesson(testUnit('matchPairs'));
    await pair('frate', 'irmão');
    expect(screen.getByRole('button', { name: 'frate par feito' })).toHaveAttribute(
      'aria-disabled',
      'true',
    );
    await pair('irmã', 'soră');
    await pair('mamă', 'mãe');
    expect(verdict('Certo.')).toBeVisible();
  });

  it('um par errado assinala-se, deixa continuar e fica no resultado', async () => {
    await renderLesson(testUnit('matchPairs'));
    await pair('frate', 'irmã');
    expect(screen.getByRole('main')).toHaveTextContent('frate, irmã. Ainda não.');
    await pair('frate', 'irmão');
    await pair('soră', 'irmã');
    await pair('mamă', 'mãe');
    expect(verdict('Ainda não.')).toBeVisible();
    const rows = screen.getByRole('list', { name: 'Resultado de cada resposta' });
    expect(rows).toHaveTextContent('A tua resposta: irmã');
    expect(within(rows).getAllByRole('img', { name: 'Certo.' })).toHaveLength(2);
  });
});

describe('pares só com o teclado', () => {
  const column = (name: string) =>
    within(screen.getByRole('list', { name })).getAllByRole('button');
  const sourceOf = (target?: HTMLElement) => {
    const pair = samples.matchPairs.pairs.find(
      (entry) => entry.target === target?.textContent.trim(),
    );
    return screen.getByRole('button', { name: pair?.source ?? '' });
  };
  const pressKey = async (element?: HTMLElement) => {
    element?.focus();
    await userEvent.keyboard('{Enter}');
  };

  it('depois de cada par, o foco vai para a primeira palavra da esquerda por ligar', async () => {
    await renderLesson(testUnit('matchPairs'));
    const [first, second, third] = column('romeno');
    // Um par errado não mexe no foco: a palavra está assinalada ali.
    await pressKey(first);
    await pressKey(sourceOf(second));
    expect(sourceOf(second)).toHaveFocus();

    await pressKey(third);
    await pressKey(sourceOf(third));
    expect(first).toHaveFocus();
    await userEvent.keyboard('{Enter}');
    await pressKey(sourceOf(first));
    expect(second).toHaveFocus();
    // O que já está feito fica fora do caminho do Tab.
    await userEvent.tab();
    expect(sourceOf(second)).toHaveFocus();
  });

  it('com o rato, o foco fica onde se carregou', async () => {
    await renderLesson(testUnit('matchPairs'));
    const [first] = column('romeno');
    if (!first) throw new Error('Missing word');
    await userEvent.click(first);
    const source = sourceOf(first);
    await userEvent.click(source);
    expect(source).toHaveFocus();
  });
});

describe('ler um texto', () => {
  it('mostra o texto e, só depois de responder, a tradução', async () => {
    await renderLesson(testUnit('reading'));
    expect(heading('Lê o texto e responde.')).toBeInTheDocument();
    expect(screen.getByRole('heading', { level: 2, name: 'Um anúncio na escada' })).toBeVisible();
    expect(screen.getByText('Caut o cameră.').closest('[lang]')).toHaveAttribute('lang', 'ro');
    expect(screen.queryByText('Procuro um quarto.')).toBeNull();
    expect(screen.getByRole('button', { name: 'Verificar' })).toBeDisabled();
    await choose('Um carro');
    await press('Verificar');
    expect(verdict('Ainda não.')).toBeVisible();
    expect(screen.getByText('Procuro um quarto.')).toHaveAttribute('lang', 'pt-PT');
    expect(screen.getByRole('radio', { name: 'Um quarto certa' })).toBeInTheDocument();
    expect(report().texto).toContain('Caut o cameră. = Procuro um quarto.');
  });

  it('também funciona sem som', async () => {
    synth.voices = [];
    await renderLesson(testUnit('reading'));
    await choose('Um quarto');
    await press('Verificar');
    expect(verdict('Certo.')).toBeVisible();
  });
});

describe('escrever um texto', () => {
  const field = () => screen.getByRole<HTMLTextAreaElement>('textbox');

  it('conta as palavras e compara com a resposta-modelo, sem dizer certo nem errado', async () => {
    const { store } = await renderLesson(testUnit('freeWriting', 'chooseForm'));
    expect(heading('Escreve um texto em romeno.')).toBeInTheDocument();
    expect(screen.getByText('Apresenta o teu irmão.')).toHaveAttribute('lang', 'pt-PT');
    expect(screen.getByText('0 palavras. O objetivo é escrever 3 a 10.')).toBeVisible();
    expect(screen.queryByText(/Am un frate/)).toBeNull();
    // Num texto, Enter muda de linha.
    await type('O teu texto', 'Am un frate.{Enter}Buna!');
    expect(field()).toHaveValue('Am un frate.\nBuna!');
    expect(screen.getByText('4 palavras. O objetivo é escrever 3 a 10.')).toBeVisible();

    await press('Comparar');
    expect(heading('Compara com um exemplo')).toHaveFocus();
    expect(screen.queryByText(/^(Certo|Quase certo|Ainda não)\.$/)).toBeNull();
    expect(screen.getByText(/Buna!/)).toHaveAttribute('lang', 'ro');
    expect(screen.getByText('Am un frate. Este înalt.', { ignore: '.sr-only' })).toBeVisible();
    expect(screen.getByText('Tenho um irmão. É alto.')).toBeVisible();
    const check = screen.getByRole('checkbox', { name: 'Usei «este».' });
    expect(check).not.toBeChecked();
    await userEvent.click(check);
    expect(check).toBeChecked();

    await press('Continuar');
    await choose('un');
    await press('Verificar');
    await press('Continuar');
    // Só conta o que tem correção.
    expect(screen.getByText('1 de 1 certa à primeira')).toBeVisible();
    expect(store.getState().progress.answers['t-u01.v.frate']).toHaveLength(1);
  });

  it('pode voltar ao texto, com o que já tinha escrito', async () => {
    await renderLesson(testUnit('freeWriting'));
    await type('O teu texto', 'Am un frate');
    await press('Comparar');
    await press('Mudar o meu texto');
    expect(field()).toHaveValue('Am un frate');
    expect(heading('Escreve um texto em romeno.')).toHaveFocus();
    await type('O teu texto', ' mic');
    await press('Comparar');
    expect(screen.getByText('Am un frate mic')).toBeVisible();
  });

  it('quem não quer escrever pode ver logo o exemplo', async () => {
    await renderLesson(testUnit('freeWriting'));
    expect(screen.getByRole('button', { name: 'Comparar' })).toBeDisabled();
    await press('Ver só o exemplo');
    expect(screen.getByText('Tenho um irmão. É alto.')).toBeVisible();
    expect(screen.getByText('Não escreveste nada desta vez.')).toBeVisible();
    await press('Continuar');
    expect(heading('Lição terminada')).toBeInTheDocument();
  });

  it('o que se escreveu nunca vai em «Reportar erro»', async () => {
    await renderLesson(testUnit('freeWriting'));
    await type('O teu texto', 'xyz segredo');
    await press('Comparar');
    expect(report().item).toBe('t-u01.ex.writing');
    expect(report().texto).toContain('Am un frate. Este înalt.');
    expect(JSON.stringify(report())).not.toContain('segredo');
  });
});

describe('ouvir', () => {
  it('ditado: o texto só aparece depois da resposta', async () => {
    const { container } = await renderLesson(testUnit('dictation'));
    // Antes da resposta, só no endereço de «Reportar erro».
    expect(report().texto).toContain('Bună seara');
    expect(heading('Escreve o que ouves.')).toBeInTheDocument();
    expect(container.textContent).not.toMatch(/seara|Boa noite/);
    await press('Ouvir');
    expect(synth.spoken).toMatchObject([{ text: 'Bună seara, Ana!', lang: 'ro-RO' }]);
    await type('A tua resposta', 'buna seara ana{Enter}');
    expect(verdict('Quase certo.')).toBeVisible();
    expect(screen.getByText('Bună seara, Ana!')).toBeVisible();
    expect(screen.getByText('Boa noite, Ana!')).toBeVisible();
  });

  it('compreensão: lê as falas todas e mostra a transcrição no fim', async () => {
    const { container } = await renderLesson(testUnit('listening'));
    expect(container.textContent).not.toMatch(/pare bine/);
    await press('Ouvir');
    await waitFor(() => {
      expect(synth.spoken.map(({ text }) => text)).toEqual(['Mă numesc Mihai.', 'Îmi pare bine!']);
    });
    await choose('Mihai');
    expect(screen.getByRole('button', { name: 'Verificar' })).toBeDisabled();
    await choose('A despedir-se');
    await press('Verificar');
    expect(verdict('Ainda não.')).toBeVisible();
    expect(screen.getByRole('radio', { name: 'Mihai certa' })).toBeChecked();
    expect(screen.getByRole('radio', { name: 'A despedir-se errada' })).toBeChecked();
    expect(
      screen.getByText('Îmi pare bine!', { ignore: '.sr-only' }).closest('[lang]'),
    ).toHaveAttribute('lang', 'ro');
  });

  it('sem voz, explica e deixa saltar todos os que precisam de som', async () => {
    synth.voices = [];
    await renderLesson(testUnit('dictation', 'chooseForm', 'listening', 'toTarget'));
    expect(
      await screen.findByText('Este exercício precisa de som', {}, { timeout: 4000 }),
    ).toBeVisible();
    expect(screen.queryByRole('textbox')).toBeNull();
    expect(report().item).toBe('t-u01.ex.dictation');
    await press('Saltar todos os que precisam de som');
    await choose('un');
    await press('Verificar');
    await press('Continuar');
    expect(heading('Escreve em romeno.')).toHaveFocus();
    await type('A tua resposta', 'Am un frate și o soră{Enter}');
    await press('Continuar');
    expect(screen.getByText('2 de 2 certas à primeira')).toBeVisible();
    expect(screen.getByText('Saltaste 2 exercícios de ouvir.')).toBeVisible();
  });

  it('com voz, também se pode saltar ou voltar atrás', async () => {
    await renderLesson(testUnit('dictation', 'chooseForm'));
    await press('Agora não posso ouvir');
    await press('Afinal posso ouvir');
    expect(screen.getByRole('textbox')).toBeInTheDocument();
    expect(heading('Escreve o que ouves.')).toHaveFocus();
    await press('Agora não posso ouvir');
    await press('Saltar este exercício');
    expect(heading('Escolhe a forma certa.')).toBeInTheDocument();
  });
});

describe('falar', () => {
  it('sem reconhecimento de voz, não aparece nem conta como falha', async () => {
    await renderLesson(testUnit('speaking', 'chooseForm'));
    expect(heading('Escolhe a forma certa.')).toBeInTheDocument();
    await choose('un');
    await press('Verificar');
    await press('Continuar');
    expect(screen.getByText('1 de 1 certa à primeira')).toBeVisible();
    expect(screen.queryByText(/Saltaste/)).toBeNull();
  });

  it('só liga o microfone depois do acordo, e lembra-se dele', async () => {
    const starts = installRecognition(() => ({ heard: ['bună ziua'] }));
    const { storage } = await renderLesson(testUnit('speaking'));
    expect(screen.getByText(/enviam o som da tua voz/)).toBeVisible();
    expect(screen.queryByRole('button', { name: 'Falar' })).toBeNull();
    await press('Aceito e quero falar');
    expect(starts).not.toHaveBeenCalled();
    // O botão do acordo desapareceu: o foco passa para o que veio no lugar dele.
    expect(screen.getByRole('button', { name: 'Falar' })).toHaveFocus();
    await press('Falar');
    expect(starts).toHaveBeenCalledWith('ro-RO');
    const heard = await screen.findByText('bună ziua');
    expect(heard.closest('[lang]')).toHaveAttribute('lang', 'ro');
    await press('Verificar');
    expect(verdict('Certo.')).toBeVisible();
    expect(await storage.read('preferences')).toMatchObject({ speaking: 'on' });
  });

  it('se não se percebeu, deixa tentar outra vez ou saltar', async () => {
    let answer: { heard: string[] } | { error: string } = { error: 'no-speech' };
    installRecognition(() => answer);
    const storage = createMemoryStorage({ preferences: { speaking: 'on' } });
    await renderLesson(testUnit('speaking', 'chooseForm'), { storage });
    await press('Falar');
    expect(await screen.findByText(/Não se ouviu nada/)).toBeVisible();
    answer = { heard: ['bine'] };
    await press('Tentar outra vez');
    await screen.findByText('bine');
    await press('Verificar');
    // Não perceber não é errar.
    expect(verdict('Não se percebeu bem.')).toBeVisible();
    expect(screen.getByText('A frase é:').nextElementSibling).toHaveTextContent('Bună ziua!');
    answer = { heard: ['bună ziua'] };
    await press('Tentar outra vez');
    expect(screen.getByRole('button', { name: 'Falar' })).toHaveFocus();
    await press('Falar');
    await screen.findByText('bună ziua');
    await press('Verificar');
    expect(verdict('Certo.')).toBeVisible();
    await press('Continuar');
    await choose('un');
    await press('Verificar');
    await press('Continuar');
    expect(screen.getByText('1 de 1 certa à primeira')).toBeVisible();
    expect(heading('Lição terminada')).toBeInTheDocument();
  });

  it('«Não quero falar» salta, guarda a escolha e aparece no resumo', async () => {
    installRecognition(() => ({ heard: [] }));
    const { storage } = await renderLesson(testUnit('speaking', 'chooseForm'));
    expect(report().item).toBe('t-u01.ex.speaking');
    await press('Não quero falar');
    expect(await storage.read('preferences')).toMatchObject({ speaking: 'off' });
    await choose('un');
    await press('Verificar');
    await press('Continuar');
    expect(screen.getByText('Saltaste 1 exercício de falar.')).toBeVisible();
  });

  it('retirar o acordo noutro separador vale logo', async () => {
    const starts = installRecognition(() => ({ heard: ['bună ziua'] }));
    const storage = createMemoryStorage({ preferences: { speaking: 'on' } });
    await renderLesson(testUnit('speaking', 'chooseForm'), { storage });
    expect(screen.getByRole('button', { name: 'Falar' })).toBeVisible();
    await act(() => storage.write('preferences', { speaking: 'ask' }));
    await screen.findByRole('button', { name: 'Aceito e quero falar' });
    await act(() => storage.write('preferences', { speaking: 'off' }));
    expect(await screen.findByRole('heading', { name: 'Escolhe a forma certa.' })).toBeVisible();
    expect(starts).not.toHaveBeenCalled();
  });

  it('com «Saltar» nas definições, nunca aparece', async () => {
    installRecognition(() => ({ heard: [] }));
    const storage = createMemoryStorage({ preferences: { speaking: 'off' } });
    await renderLesson(testUnit('speaking', 'chooseForm'), { storage });
    expect(heading('Escolhe a forma certa.')).toBeInTheDocument();
  });
});

it('cada exercício tem o id e o texto em «Reportar erro», sem marcas nem a resposta', async () => {
  await renderLesson(testUnit('toTarget'));
  expect(report()).toMatchObject({ item: samples.toTarget.id });
  expect(report().texto).toContain('Porque frate é assim.');
  await type('A tua resposta', 'xyz segredo{Enter}');
  expect(report()).toMatchObject({ item: samples.toTarget.id });
  expect(JSON.stringify(report())).not.toContain('segredo');
});

describe('quadros', () => {
  const withLemma = (lemma: string) => {
    const unit = testUnit('inflection');
    return {
      ...unit,
      exercises: unit.exercises.map((exercise) =>
        exercise.type === 'inflection' ? { ...exercise, lemma } : exercise,
      ),
    };
  };

  it('uma palavra só aparece em grande', async () => {
    await renderLesson(withLemma('a fi'));
    expect(screen.getByText('a fi')).toBeVisible();
  });

  it('uma lista que os campos já dizem não se repete em grande', async () => {
    await renderLesson(withLemma('eu, tu'));
    expect(screen.queryByText('eu,')).toBeNull();
    expect(screen.queryByText(/eu, tu/)).toBeNull();
    expect(screen.getByRole('textbox', { name: 'eu' })).toBeVisible();
  });
});
