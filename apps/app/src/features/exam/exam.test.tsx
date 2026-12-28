import { emptyProgress, readProgress, type LessonProgress, type Progress } from '@ponte/core';
import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { createMemoryStorage } from '../../storage/memoryStorage.ts';
import type { StorageAdapter } from '../../storage/storageAdapter.ts';
import { makeUnit, type CourseShape } from '../../test/course.ts';
import { makeExam } from '../../test/exam.ts';
import { installRecognition, installSpeech, removeSpeech } from '../../test/fakeSpeech.ts';
import { failedTest, lessonsDone, progressWith, storageWith } from '../../test/progress.ts';
import { renderApp } from '../../test/renderApp.tsx';
import { heading, press } from '../../test/renderLesson.tsx';

const exam = makeExam();
const units = [1, 2, 3].map(makeUnit);
/** O A1 tem as duas primeiras unidades, todas escritas; a terceira é do A2. */
const shape: CourseShape = { exam, inFirstLevel: 2, plannedUnits: 2 };

const lessonsOf = (...parts: Pick<Progress, 'lessons'>[]) =>
  Object.assign({}, ...parts.map(({ lessons }) => lessons)) as Progress['lessons'];
const levelDone = lessonsOf(lessonsDone('t-u01'), lessonsDone('t-u02'));
const attempt = (change: Partial<LessonProgress>): LessonProgress => ({
  doneAt: 3000,
  bestScore: 0.86,
  runs: 1,
  recorded: { startedAt: 3000, entries: 8, isFinished: true },
  last: { at: 3000, score: 0.86 },
  ...change,
});
const half = { startedAt: 3000, entries: 3, isFinished: false };
const progressAt = (lessons: Progress['lessons']) => storageWith(progressWith([], { lessons }));

const openHome = async (lessons: Progress['lessons'], change: CourseShape = {}) => {
  const view = await renderApp('/', progressAt(lessons), { units, ...shape, ...change });
  await screen.findByRole('heading', { level: 1 });
  return view;
};
it('com tudo feito no nível seguinte, o exame por fazer não esconde esse nível', async () => {
  await openHome(lessonsOf({ lessons: levelDone }, lessonsDone('t-u03')));
  expect(screen.getByText(/^Romeno · A2/i)).toBeVisible();
  expect(screen.getByRole('heading', { level: 2, name: 'Percurso do A2' })).toBeInTheDocument();
  expect(screen.getByText('Titlu 3')).toBeVisible();
  // O exame continua a ser o que há para fazer.
  expect(screen.getByRole('heading', { level: 1, name: 'Exame do A1' })).toBeVisible();
});

/** Última linha do índice do A1. */
const lastRow = () => {
  const link = screen.queryByRole('link', { name: /^Exame do A1/ });
  const row = link ?? screen.queryByText('Exame do A1', { selector: 'li *' })?.closest('li');
  if (!row) throw new Error('sem exame no percurso');
  return row;
};

beforeEach(() => {
  installSpeech();
});
afterEach(removeSpeech);

describe('no percurso', () => {
  it('fica fechado até ao fim do nível, também com a última unidade por carregar', async () => {
    for (const lessons of [{}, lessonsDone('t-u01').lessons]) {
      const { unmount } = await openHome(lessons);
      expect(lastRow()).toHaveTextContent('Abre no fim da última unidade.');
      expect(within(lastRow()).getByRole('img', { name: 'ainda fechado' })).toBeVisible();
      expect(screen.queryByRole('link', { name: /Exame/ })).toBeNull();
      unmount();
    }
  });

  it('com unidades em preparação, o exame ainda não aparece', async () => {
    await openHome(levelDone, { plannedUnits: 3 });
    expect(screen.queryByText(/Exame/)).toBeNull();
    expect(screen.getByText('Mais 1 unidade em preparação')).toBeVisible();
  });

  it('abre no fim do nível, mesmo com o último teste por passar, e o Início sugere-o', async () => {
    await openHome({ ...levelDone, 't-u02.test': failedTest });
    expect(heading('Exame do A1')).toBeVisible();
    expect(screen.getByText('Primeiros passos')).toHaveAttribute('lang', 'pt-PT');
    expect(screen.getByRole('link', { name: 'Fazer o exame' })).toHaveAttribute(
      'href',
      '/lesson/a1.exam',
    );
    expect(lastRow()).toHaveAttribute('aria-current', 'step');
    expect(lastRow()).toHaveTextContent('25 min');
    // É opcional: o nível seguinte já está aberto.
    expect(screen.getByRole('link', { name: 'Seguir já para o A2' })).toHaveAttribute(
      'href',
      '/lesson/t-u03.l1',
    );
  });

  it('a meio, retoma-se', async () => {
    const midway = attempt({ doneAt: null, bestScore: null, runs: 0, recorded: half });
    delete midway.last;
    await openHome({ ...levelDone, 'a1.exam': midway });
    expect(screen.getByRole('link', { name: 'Retomar o exame' })).toBeVisible();
    expect(lastRow()).toHaveTextContent('A meio');
  });

  it('feito, mostra a melhor nota e segue para o nível seguinte', async () => {
    await openHome({
      ...levelDone,
      'a1.exam': attempt({ runs: 2, last: { at: 4000, score: 0.5 } }),
    });
    expect(screen.getByRole('heading', { level: 1, name: 'Titlu 3' })).toBeVisible();
    expect(lastRow()).toHaveTextContent(/Melhor nota: 86\s?%/);
    expect(within(lastRow()).getByRole('img', { name: 'feito' })).toBeVisible();
  });

  it('passado, e sem mais nada para fazer, o Início dá os parabéns pelo exame', async () => {
    const only = { units: units.slice(0, 2) };
    await renderApp('/', progressAt({ ...levelDone, 'a1.exam': attempt({}) }), {
      ...shape,
      ...only,
    });
    expect(await screen.findByText(/^Passaste no exame do A1\./)).toBeVisible();
    expect(screen.queryByText(/Chegaste ao fim da unidade/)).toBeNull();
  });

  it('por passar não tranca nada, e a nota não se arredonda para cima', async () => {
    const failed = attempt({ doneAt: null, bestScore: 0.696 });
    await openHome({ ...levelDone, 'a1.exam': failed });
    expect(screen.getByRole('heading', { level: 1, name: 'Titlu 3' })).toBeVisible();
    expect(lastRow()).toHaveTextContent(/Melhor nota: 69\s?%.*Por passar/);
  });

  it('se for a única coisa que falta, o Início propõe repeti-lo', async () => {
    const only = { units: units.slice(0, 2) };
    const failed = attempt({ doneAt: null, bestScore: 0.6 });
    await renderApp('/', progressAt({ ...levelDone, 'a1.exam': failed }), { ...shape, ...only });
    expect(await screen.findByRole('link', { name: 'Repetir o exame' })).toBeVisible();
    expect(screen.getByText(/60\s?%, e passa-se com 70\s?%/)).toBeVisible();
    expect(screen.queryByRole('link', { name: /Seguir já/ })).toBeNull();
  });

  it('quem já começou o nível seguinte não volta atrás por causa do exame', async () => {
    await openHome(lessonsOf({ lessons: levelDone }, lessonsDone('t-u03', ['l1'])));
    expect(screen.getByRole('link', { name: 'Continuar' })).toHaveAttribute(
      'href',
      '/lesson/t-u03.l2',
    );
    expect(lastRow()).toHaveAttribute('href', '/lesson/a1.exam');
  });
});

/** Responde ao que está no ecrã. As palavras vêm do exame inventado. */
const choose = async (isRight: boolean, right: string) => {
  const [first, second] = screen.getAllByRole('radio');
  const isFirst = first?.closest('label')?.textContent.trim() === right;
  const option = isFirst === isRight ? first : second;
  if (option) await userEvent.click(option);
  await press('Verificar');
  await press('Continuar');
};
const write = async (text: string) => {
  await userEvent.type(screen.getByRole('textbox'), `${text}{Enter}`);
  await press('Continuar');
};
/** Faz uma pergunta de cada vez, pela ordem do exame. */
const reply = async (index: number, isRight = true) => {
  const exercise = exam.sections.flatMap(({ exercises }) => exercises)[index];
  if (exercise?.type === 'multipleChoice') {
    await choose(isRight, exercise.options.find(({ correct }) => correct)?.text ?? '');
  } else if (exercise?.type === 'translation') {
    await write(isRight ? (exercise.answers[0] ?? '') : 'zzz');
  } else if (exercise?.type === 'dictation') {
    await write(isRight ? exercise.phrase.target : 'zzz');
  }
};
const openExam = async (storage: StorageAdapter = progressAt(levelDone)) => {
  const view = await renderApp('/lesson/a1.exam', storage, { units, ...shape });
  await screen.findByRole('heading', { level: 1 });
  return view;
};
const part = () => {
  const found = screen
    .getAllByRole('status')
    .find(({ textContent }) => textContent.startsWith('Parte'));
  return found?.textContent;
};
const saved = async (storage: StorageAdapter) => {
  const read = readProgress(await storage.read('progress:ro-pt-pt'));
  return read.status === 'ok' ? read.progress : emptyProgress('ro-pt-pt');
};
/** «4 de 6» ou «Não feita», pela parte. */
const resultOf = (name: string) =>
  screen.getByText(name, { selector: 'li span' }).closest('li')?.textContent;

describe('entrada', () => {
  it('diz o que esperar antes da primeira pergunta', async () => {
    await openExam();
    expect(heading('Exame do A1')).toBeVisible();
    expect(screen.getByText('8 perguntas, cerca de 25 min. Não há limite de tempo.')).toBeVisible();
    expect(
      screen.getByText('Ouvir · Ler · Vocabulário e gramática · Escrever · Falar'),
    ).toBeVisible();
    expect(screen.getByText('Falar é opcional e não conta para a nota.')).toBeVisible();
    expect(screen.getByText(/Passa-se com 70\s?%/)).toBeVisible();
    expect(screen.getByText(/vês logo a correção, e os erros não voltam/)).toBeVisible();
    expect(screen.getByText(/A primeira parte precisa de som/)).toBeVisible();
    expect(screen.queryByRole('button', { name: 'Ver o último resultado' })).toBeNull();
    expect(screen.getByText(/continuar depois/)).toBeVisible();
    expect(screen.queryByText(/não tem uma voz/)).toBeNull();
    expect(part()).toBeUndefined();
  });

  it('sem voz, avisa já e começa na parte seguinte', async () => {
    removeSpeech();
    await openExam();
    expect(screen.getByText(/não tem uma voz em romeno.*ficam por fazer/)).toBeVisible();
    await press('Começar o exame');
    expect(part()).toBe('Parte 2: Ler');
    expect(screen.queryByText('Este exercício precisa de som')).toBeNull();
  });

  it('sem exame no curso, o endereço não existe', async () => {
    await renderApp('/lesson/a1.exam', progressAt(levelDone), { units, plannedUnits: 3 });
    expect(await screen.findByRole('heading', { name: 'Esta página não existe' })).toBeVisible();
  });
});

describe('durante', () => {
  it('um toque duplo em «Começar» não cai em «Agora não posso ouvir»', async () => {
    await openExam();
    const clock = vi.spyOn(Event.prototype, 'timeStamp', 'get').mockReturnValue(1000);
    const touch = (name: string) =>
      userEvent.pointer({ keys: '[TouchA]', target: screen.getByRole('button', { name }) });
    await touch('Começar o exame');
    await touch('Agora não posso ouvir');
    expect(screen.queryByText('Sem som, por agora')).toBeNull();
    clock.mockReturnValue(2000);
    await touch('Agora não posso ouvir');
    expect(screen.getByText('Sem som, por agora')).toBeVisible();
    clock.mockRestore();
  });

  it('o cabeçalho diz sempre a parte, e a que mudou', async () => {
    installRecognition(() => ({ heard: ['zzz'] }));
    await openExam();
    await press('Começar o exame');
    const seen = [];
    for (let index = 0; index < 7; index++) {
      seen.push(part());
      await reply(index);
    }
    seen.push(part());
    const [listening, reading, words, writing] = [
      'Parte 1: Ouvir',
      'Parte 2: Ler',
      'Parte 3: Vocabulário e gramática',
      'Parte 4: Escrever',
    ];
    expect(seen).toEqual([
      ...[listening, reading, reading, words, words, writing, writing],
      'Parte 5: Falar (não conta)',
    ]);
    expect(screen.getByRole('link', { name: 'Fechar o exame' })).toBeVisible();
    expect(screen.getByRole('progressbar', { name: 'Progresso do exame' })).toHaveAttribute(
      'aria-valuetext',
      '7 de 8',
    );
  });

  it('um erro não volta, e retoma-se a meio', async () => {
    const storage = progressAt(levelDone);
    const first = await openExam(storage);
    await press('Começar o exame');
    await reply(0);
    await reply(1, false);
    await waitFor(async () => {
      expect((await saved(storage)).lessons['a1.exam']?.recorded.entries).toBe(2);
    });
    first.unmount();

    await openExam(storage);
    expect(screen.getByText('Continuas onde ficaste.')).toBeVisible();
    expect(part()).toBe('Parte 2: Ler');
    expect(screen.getByRole('progressbar')).toHaveAttribute('aria-valuetext', '2 de 8');
  });
});

describe('resultado', () => {
  /** Faz o exame, a falhar estas perguntas. O reconhecimento de voz não existe: falar salta-se. */
  const take = async (misses: readonly number[], from = 0) => {
    await press('Começar o exame');
    for (let index = from; index < 7; index++) await reply(index, !misses.includes(index));
  };

  it('por passar: nota, partes, unidades a rever e respostas, sem trancar nada', async () => {
    const storage = progressAt(levelDone);
    await openExam(storage);
    await take([2, 4, 5]);
    expect(heading('Ainda não passaste no exame do A1')).toHaveFocus();
    // 4 em 7 são 57,1 %.
    expect(screen.getByText(/^57\s?%$/)).toBeVisible();
    expect(screen.getByText('4 de 7 respostas certas.')).toBeVisible();
    expect(screen.getByText(/Passa-se com 70\s?%.*o percurso continua aberto/)).toBeVisible();
    expect(resultOf('Ouvir')).toContain('1 de 1');
    expect(resultOf('Ler')).toContain('1 de 2');
    expect(resultOf('Escrever')).toContain('1 de 2');
    expect(resultOf('Falar')).toBe('FalarNão feitaNão conta para a nota.');
    expect(screen.queryByText('A nota só conta as partes que fizeste.')).toBeNull();

    const link = screen.getByRole('link', { name: 'Revisão da unidade 2' });
    expect(link).toHaveAttribute('href', '/lesson/t-u02.rev');
    expect(screen.getByText('Titlu 2')).toBeVisible();
    expect(screen.queryByRole('link', { name: 'Revisão da unidade 1' })).toBeNull();
    const list = screen.getByRole('heading', { name: 'Para rever' }).nextElementSibling;
    expect(within(list as HTMLElement).getAllByRole('listitem')).toHaveLength(3);
    // Noutro nível, «Unidade 1» sozinho parecia a que já se fez.
    expect(await screen.findByRole('link', { name: 'A seguir: A2 · Unidade 1' })).toBeVisible();
    expect((await saved(storage)).lessons['a1.exam']).toMatchObject({ runs: 1, doneAt: null });

    await press('Repetir o exame');
    expect(part()).toBe('Parte 1: Ouvir');
    expect(screen.getByRole('progressbar')).toHaveAttribute('aria-valuetext', '0 de 8');
  });

  it('depois de sair, o último resultado volta a ver-se', async () => {
    const storage = progressAt(levelDone);
    const first = await openExam(storage);
    await take([2]);
    await waitFor(async () => {
      expect((await saved(storage)).lessons['a1.exam']?.recorded.isFinished).toBe(true);
    });
    first.unmount();

    await openExam(storage);
    expect(heading('Exame do A1')).toBeVisible();
    await press('Ver o último resultado');
    expect(heading('Passaste no exame do A1')).toHaveFocus();
    expect(screen.getByText('6 de 7 respostas certas.')).toBeVisible();
    expect((await saved(storage)).lessons['a1.exam']).toMatchObject({ runs: 1 });
    await press('Repetir o exame');
    expect(part()).toBe('Parte 1: Ouvir');
  });

  it('uma parte não feita não é uma parte falhada', async () => {
    removeSpeech();
    await openExam();
    await take([], 1);
    expect(heading('Passaste no exame do A1')).toBeVisible();
    expect(screen.getByText(/^100\s?%$/)).toBeVisible();
    expect(resultOf('Ouvir')).toBe('OuvirNão feita');
    expect(screen.getByText('A nota só conta as partes que fizeste.')).toBeVisible();
    expect(screen.queryByRole('heading', { name: 'Unidades a rever' })).toBeNull();
    expect(screen.getByText('Acertaste tudo. Não há erros para rever.')).toBeVisible();
  });
});

describe('nos outros ecrãs', () => {
  it('depois do último teste do nível, segue para o exame', async () => {
    const lessons = lessonsOf(
      lessonsDone('t-u01'),
      lessonsDone('t-u02', ['l1', 'l2', 'l3', 'l4', 'rev']),
    );
    await renderApp('/lesson/t-u02.test', progressAt(lessons), { units, ...shape });
    await userEvent.click(await screen.findByRole('button', { name: 'Começar o teste' }));
    for (let i = 0; i < 5; i++) {
      await press('Não sei');
      await press('Continuar');
    }
    expect(await screen.findByRole('link', { name: 'A seguir: Exame do A1' })).toHaveAttribute(
      'href',
      '/lesson/a1.exam',
    );
  });

  it('o Progresso mostra a melhor nota e a última', async () => {
    const taken = attempt({ runs: 2, last: { at: 4000, score: 0.5 } });
    await renderApp('/progress', progressAt({ ...levelDone, 'a1.exam': taken }), {
      units,
      ...shape,
    });
    const stat = async (name: string) => (await screen.findByText(name)).nextElementSibling;
    expect(await stat('Exame do A1: melhor nota')).toHaveTextContent(/^86\s?%$/);
    expect(await stat('Exame do A1: última nota')).toHaveTextContent(/^50\s?%$/);
  });

  it('sem exame feito, o Progresso não fala dele', async () => {
    await renderApp('/progress', progressAt(levelDone), { units, ...shape });
    await screen.findByText('Tempo total');
    expect(screen.queryByText(/Exame/)).toBeNull();
  });
});

it('sem nada guardado, a app abre na mesma com um exame no curso', async () => {
  await renderApp('/', createMemoryStorage(), { units, ...shape });
  expect(await screen.findByRole('link', { name: 'Começar' })).toBeVisible();
});
