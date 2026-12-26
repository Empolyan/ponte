import {
  buildAgenda,
  planDailyReview,
  readProgress,
  recordSession,
  type Progress,
} from '@ponte/core';
import { act, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { createMemoryStorage } from '../../storage/memoryStorage.ts';
import type { StorageAdapter } from '../../storage/storageAdapter.ts';
import { makeUnit, word } from '../../test/course.ts';
import { installSpeech, removeSpeech, type FakeSynth } from '../../test/fakeSpeech.ts';
import { failedTest, lessonsDone, progressWith } from '../../test/progress.ts';
import { renderApp } from '../../test/renderApp.tsx';
import { heading, press } from '../../test/renderLesson.tsx';
import { DAY, runSession, study, timeZone } from '../../test/study.ts';
import { languages } from '../../test/unit.ts';

const PROGRESS = 'progress:ro-pt-pt';
const SESSION = 'session:ro-pt-pt:daily-review';
/** Segunda-feira, 23 de março de 2026, às 19h em Lisboa. */
const NOW = Date.UTC(2026, 2, 23, 19);
const [first, second] = [makeUnit(1), makeUnit(2)];
const units = [first, second];
const words = Array.from({ length: 24 }, (_, n) => word(n));

let synth: FakeSynth;
beforeEach(() => {
  // Só a data: os temporizadores continuam a andar.
  vi.useFakeTimers({ toFake: ['Date'], now: NOW });
  synth = installSpeech();
});
afterEach(() => {
  removeSpeech();
  vi.useRealTimers();
});

/** Progresso de quem fez estas lições sem errar, a última há `daysAgo` dias, e nenhuma revisão. */
const studied = (lessons: string[], daysAgo: number, lessonsPerDay = 1) => {
  const days = Math.ceil(lessons.length / lessonsPerDay);
  const start = NOW - (daysAgo + days - 1) * DAY;
  const how = { mistakes: Infinity, isReviewing: false };
  return study({ units, languages, lessons, lessonsPerDay, start, days, ...how });
};
/** Plano da revisão diária num certo instante, como a app o faz. */
const planAt = (progress: Progress, now: number, limit = 20) => {
  const agenda = buildAgenda(progress, { now, timeZone });
  const { plan } = planDailyReview({ units, progress, languages, agenda, limit });
  if (!plan) throw new Error('Nothing to review');
  return plan;
};
const storageOf = (progress: unknown, more = {}) =>
  createMemoryStorage({ [PROGRESS]: progress, ...more });
const open = (path: string, storage?: StorageAdapter) => renderApp(path, storage, { units });
const reviewLink = () => screen.findByRole('link', { name: 'Rever', description: /para rever$/ });
const saved = async (storage: StorageAdapter) => {
  const read = readProgress(await storage.read(PROGRESS));
  if (read.status !== 'ok') throw new Error(read.status);
  return read.progress;
};

/** Responde ao exercício que está no ecrã e segue em frente. */
async function answer(isRight = true, scope = document.body) {
  const here = within(scope);
  const title = here.getByRole('heading', { level: 1 }).textContent;
  if (title === 'Escolhe a forma certa.') {
    await userEvent.click(here.getByRole('radio', { name: isRight ? 'un' : 'o' }));
  } else if (title === 'Escreve o que ouves.') {
    await userEvent.click(here.getByRole('button', { name: /^Ouvir / }));
    await userEvent.type(here.getByRole('textbox'), synth.spoken.at(-1)?.text ?? '');
  } else {
    const asked = words.find(
      ({ target, source }) => here.queryByText(target) ?? here.queryByText(source),
    );
    const text = title.includes('romeno') ? asked?.target : asked?.source;
    await userEvent.type(here.getByRole('textbox'), isRight ? (text ?? '') : 'zzz');
  }
  await userEvent.click(here.getByRole('button', { name: 'Verificar' }));
  await userEvent.click(here.getByRole('button', { name: 'Continuar' }));
}

describe('o que há para rever', () => {
  it('sem lições feitas, explica e leva à primeira; o Início não fala de revisão', async () => {
    const { unmount } = await open('/review');
    expect(await screen.findByText(/voltam aqui no dia certo/)).toBeVisible();
    expect(screen.getByRole('link', { name: 'Fazer uma lição' })).toHaveAttribute(
      'href',
      '/lesson/t-u01.l1',
    );
    unmount();
    await open('/');
    await screen.findByRole('link', { name: 'Começar' });
    expect(within(screen.getByRole('main')).queryByText(/rever/i)).toBeNull();
  });

  it('diz quantas palavras e notas são, o tempo e o que volta nos próximos dias', async () => {
    // A lição 1 foi há dois dias: volta hoje. A 2 foi ontem: volta amanhã.
    const progress = studied(['t-u01.l1', 't-u01.l2'], 1);
    const { unmount } = await open('/review', storageOf(progress));
    expect(await screen.findByText('3 palavras e 1 nota para rever hoje')).toBeVisible();
    expect(screen.getByText('4 exercícios, cerca de 3 min.')).toBeVisible();
    expect(screen.getByRole('link', { name: 'Começar' })).toHaveAttribute(
      'href',
      '/lesson/daily-review',
    );
    const days = within(screen.getByRole('main')).getAllByRole('listitem');
    expect(days).toHaveLength(7);
    expect(days[0]).toHaveTextContent(/^amanhã 4$/);
    expect(days[1]).toHaveTextContent(/^quarta-feira 0$/);
    unmount();

    await open('/', storageOf(progress));
    expect(await reviewLink()).toHaveAttribute('href', '/lesson/daily-review');
    // A mesma conta nos dois ecrãs.
    expect(screen.getByText('3 palavras e 1 nota para rever')).toBeVisible();
    // A lição nova continua a ser o destaque.
    expect(screen.getByRole('link', { name: 'Continuar' })).toHaveAttribute(
      'href',
      '/lesson/t-u01.l3',
    );
  });

  it('sem nada em dia, diz quando volta a haver e deixa adiantar', async () => {
    const storage = storageOf(studied(['t-u01.l1'], 0));
    const { unmount } = await open('/', storage);
    expect(await screen.findByText('Nada para rever hoje')).toBeVisible();
    unmount();
    await open('/review', storage);
    expect(await screen.findByText('Hoje não há nada para rever')).toBeVisible();
    expect(screen.getByText(/voltam depois de amanhã\./)).toBeVisible();
    await userEvent.click(screen.getByRole('link', { name: 'Rever mais' }));
    const bar = await screen.findByRole('progressbar');
    expect(bar).toHaveAttribute('aria-valuetext', expect.stringMatching(/^0 de [1-9]/));
  });

  it('o que não cabe na sessão não se conta, e depois dela o dia está feito', async () => {
    const progress = studied(['t-u01.l1', 't-u01.l2', 't-u01.l3', 't-u01.l4'], 9, 4);
    const preferences = { dailyGoalMinutes: 5 };
    const { unmount } = await open('/review', storageOf(progress, { preferences }));
    // 16 coisas em dia, e um objetivo de 5 minutos dá para 10 exercícios.
    expect(await screen.findByText(/^10 exercícios, cerca de 7 min\./)).toBeVisible();
    expect(screen.getByText(/mas isto chega por hoje/)).toBeVisible();
    expect(screen.getByRole('main')).not.toHaveTextContent('16');
    unmount();

    const session = runSession(planAt(progress, NOW, 10), NOW - 600_000);
    const after = recordSession(progress, session, planAt(progress, NOW, 10), timeZone);
    const storage = storageOf(after, { preferences, [SESSION]: session });
    const start = await open('/', storage);
    expect(await screen.findByText('Revisão de hoje feita')).toBeVisible();
    expect(screen.queryByText(/para rever/)).toBeNull();
    start.unmount();
    await open('/review', storage);
    expect(await screen.findByText(/Se tiveres tempo, há mais para rever/)).toBeVisible();
    expect(screen.getByRole('link', { name: 'Rever mais' })).toBeVisible();
  });

  it('sem voz romena, a nota que só se treina a ouvir fica à espera e pode ler-se', async () => {
    synth.voices = [];
    const storage = storageOf(studied(['t-u01.l2'], 2));
    await open('/review', storage);
    // O ecrã espera um pouco pela lista de vozes do dispositivo.
    expect(
      await screen.findByText(
        /só se treina a ouvir, e este dispositivo não tem uma voz em romeno/,
        undefined,
        {
          timeout: 4000,
        },
      ),
    ).toBeVisible();
    expect(screen.getByRole('link', { name: 'Nota 1.2' })).toHaveAttribute(
      'href',
      '/grammar/t-u01.g.l2',
    );
    expect(screen.getByText('3 palavras para rever hoje')).toBeVisible();
    await userEvent.click(screen.getByRole('link', { name: 'Começar' }));
    expect(await screen.findByRole('progressbar')).toHaveAttribute('aria-valuetext', '0 de 3');
    for (let i = 0; i < 3; i++) await answer();
    expect(heading('Revisão terminada')).toBeInTheDocument();
  });
});

describe('fazer a revisão', () => {
  it(
    'junta unidades, repete os erros, guarda e segue para a lição nova',
    { timeout: 20_000 },
    async () => {
      // Uma lição de cada unidade, no mesmo dia.
      const storage = storageOf(studied(['t-u01.l1', 't-u02.l1'], 2, 2));
      await open('/', storage);
      await userEvent.click(await reviewLink());
      const report = () =>
        new URL(
          screen.getByRole<HTMLAnchorElement>('link', { name: 'Reportar erro' }).href,
        ).searchParams.get('item');
      await screen.findByRole('progressbar');
      expect(document.title).toBe('Revisão · Ponte');
      const before = await saved(storage);
      const seen = new Set<string>();
      const total = Number(
        screen.getByRole('progressbar').getAttribute('aria-valuetext')?.split(' ').at(-1),
      );
      for (let i = 0; i < total; i++) {
        seen.add(report()?.split('.')[0] ?? '');
        await answer(i > 0);
      }
      expect([...seen].sort()).toEqual(['t-u01', 't-u02']);
      expect(screen.getByRole('progressbar')).toHaveAttribute(
        'aria-valuetext',
        'A rever o que falhou',
      );
      await answer();
      expect(heading('Revisão terminada')).toHaveFocus();
      expect(screen.getByText(`${total - 1} de ${total} certas à primeira`)).toBeVisible();
      expect(screen.getByText('Acertaste quando voltou.')).toBeVisible();
      expect(await screen.findByText(/ficou guardado/)).toBeVisible();
      expect(screen.getByRole('link', { name: 'A seguir: Lição 2 da unidade 1' })).toHaveAttribute(
        'href',
        '/lesson/t-u01.l2',
      );
      const after = await saved(storage);
      expect(after.exercises.total).toBe(before.exercises.total + total);
      expect(after.lessons['daily-review']).toMatchObject({ runs: 1 });

      await userEvent.click(screen.getByRole('link', { name: 'Voltar ao início' }));
      expect(await screen.findByText('Revisão de hoje feita')).toBeVisible();
    },
  );

  it('a meio, retoma no mesmo sítio, a partir do Início ou de «Rever»', async () => {
    const storage = storageOf(studied(['t-u01.l1'], 2));
    const { unmount } = await open('/lesson/daily-review', storage);
    await screen.findByRole('progressbar');
    await answer();
    await userEvent.click(screen.getByRole('link', { name: 'Fechar a revisão' }));
    expect(await screen.findByText('Revisão a meio')).toBeVisible();
    unmount();

    await open('/review', storage);
    expect(await screen.findByText('Ficaste a meio da revisão')).toBeVisible();
    expect(screen.getByText('Faltam 3 exercícios, cerca de 2 min.')).toBeVisible();
    await userEvent.click(screen.getByRole('link', { name: 'Retomar' }));
    expect(await screen.findByText('Continuas onde ficaste.')).toBeVisible();
    expect(screen.getByRole('progressbar')).toHaveAttribute('aria-valuetext', '1 de 4');
  });

  it('a que ficou a meio ontem não se retoma: hoje conta de novo', async () => {
    const progress = studied(['t-u01.l1'], 3);
    const yesterday = NOW - DAY;
    const plan = planAt(progress, yesterday);
    const session = runSession(plan, yesterday, { until: 1, isRight: () => false });
    const storage = storageOf(recordSession(progress, session, plan, timeZone), {
      [SESSION]: session,
    });
    await open('/review', storage);
    expect(await screen.findByText('3 palavras e 1 nota para rever hoje')).toBeVisible();
    await userEvent.click(screen.getByRole('link', { name: 'Começar' }));
    expect(await screen.findByRole('progressbar')).toHaveAttribute('aria-valuetext', '0 de 4');
    expect(screen.queryByText(/corrigid/)).toBeNull();
    const answers = async () => Object.values((await saved(storage)).answers).flat().length;
    const count = await answers();
    await answer();
    await waitFor(async () => {
      expect(await answers()).toBeGreaterThan(count);
    });
  });

  it('a de ontem não prende a de hoje, mesmo com os mesmos exercícios', async () => {
    // Só a nota está em dia, e só tem um exercício: o plano é igual nos dois dias.
    const progress: Progress = {
      ...studied(['t-u01.l1'], 5),
      answers: { 't-u01.g.l1': [[Math.floor((NOW - 5 * DAY) / 1000), 3]] },
    };
    const plan = planAt(progress, NOW - DAY);
    const session = runSession(plan, NOW - DAY, { until: 1, isRight: () => false });
    const before = recordSession(progress, session, plan, timeZone);
    expect(planAt(before, NOW).fingerprint).toBe(plan.fingerprint);
    const storage = storageOf(before, { [SESSION]: session });
    await open('/lesson/daily-review', storage);
    expect(await screen.findByRole('progressbar')).toHaveAttribute('aria-valuetext', '0 de 1');
    await answer();
    expect(await screen.findByRole('heading', { name: 'Revisão terminada' })).toBeVisible();
    expect((await saved(storage)).answers['t-u01.g.l1']).toHaveLength(3);
  });

  it('«Rever mais» no resumo começa outra sessão', async () => {
    const storage = storageOf(studied(['t-u01.l1', 't-u01.l2'], 1));
    await open('/lesson/daily-review', storage);
    await screen.findByRole('progressbar');
    for (let i = 0; i < 4; i++) await answer();
    await press('Rever mais');
    expect(screen.getByRole('progressbar').getAttribute('aria-valuetext')).toMatch(/^0 de [1-9]/);
    expect(screen.queryByText('Revisão terminada')).toBeNull();
  });

  it('«Rever mais» deixado a meio não é uma dívida: o dia continua feito e retoma-se ali', async () => {
    const storage = storageOf(studied(['t-u01.l1', 't-u01.l2'], 1));
    const { unmount } = await open('/lesson/daily-review', storage);
    await screen.findByRole('progressbar');
    for (let i = 0; i < 4; i++) await answer();
    await press('Rever mais');
    await answer();
    const position = screen.getByRole('progressbar').getAttribute('aria-valuetext') ?? '';
    expect(position).toMatch(/^1 de /);
    await userEvent.click(screen.getByRole('link', { name: 'Fechar a revisão' }));
    expect(await screen.findByText('Revisão de hoje feita')).toBeVisible();
    expect(screen.queryByText('Revisão a meio')).toBeNull();
    unmount();

    await open('/review', storage);
    expect(await screen.findByText('Revisão de hoje feita')).toBeVisible();
    expect(screen.getByRole('main')).not.toHaveTextContent(/a meio|Falta/);
    await userEvent.click(screen.getByRole('link', { name: 'Rever mais' }));
    expect(await screen.findByText('Continuas onde ficaste.')).toBeVisible();
    expect(screen.getByRole('progressbar')).toHaveAttribute('aria-valuetext', position);
  });

  it('com planos diferentes em dois separadores, o atrasado passa para o plano do outro', async () => {
    const storage = storageOf(studied(['t-u01.l1', 't-u01.l2'], 1));
    // Um separador abriu quando ainda não havia voz.
    synth.voices = [];
    const old = await open('/lesson/daily-review', storage);
    await within(old.container).findByRole('progressbar', undefined, { timeout: 4000 });
    synth.voices = installSpeech().getVoices();
    await answer(true, old.container);

    // O outro abre no dia em que já há mais para rever, e avança.
    vi.setSystemTime(NOW + DAY);
    const other = await open('/lesson/daily-review', storage);
    await within(other.container).findByRole('progressbar');
    const total = within(other.container)
      .getByRole('progressbar')
      .getAttribute('aria-valuetext')
      ?.split(' ')
      .at(-1);
    await answer(true, other.container);
    await answer(true, other.container);

    await act(async () => {
      document.dispatchEvent(new Event('visibilitychange'));
      await new Promise((resolve) => setTimeout(resolve, 20));
    });
    expect(
      await within(old.container).findByText(/Avançaste nesta revisão noutro separador/),
    ).toBeVisible();
    expect(within(old.container).getByRole('progressbar')).toHaveAttribute(
      'aria-valuetext',
      `2 de ${total ?? ''}`,
    );
  });

  it('aberta sem nada para rever, leva ao ecrã que explica', async () => {
    const { router } = await open('/lesson/daily-review');
    expect(await screen.findByText(/voltam aqui no dia certo/)).toBeVisible();
    expect(router.state.location.pathname).toBe('/review');
  });
});

describe('o que vem a seguir, no resumo', () => {
  const lessons = ['l1', 'l2', 'l3', 'l4'];
  const next = () => screen.findByRole('link', { name: /^A seguir/ });

  it('depois da revisão diária, diz de que unidade é a revisão', async () => {
    // Só a revisão da unidade 1 está por fazer.
    const progress = { ...studied(['t-u01.l1'], 2), ...lessonsDone('t-u01', lessons) };
    await open('/lesson/daily-review', storageOf(progress));
    await screen.findByRole('progressbar');
    for (let i = 0; i < 4; i++) await answer();
    expect(heading('Revisão terminada')).toBeInTheDocument();
    expect(await next()).toHaveAccessibleName('A seguir: Revisão da unidade 1');
    expect(await next()).toHaveAttribute('href', '/lesson/t-u01.rev');
  });

  it('com um teste antigo por passar, diz de que unidade é o teste', async () => {
    const progress = progressWith([], {
      lessons: {
        ...lessonsDone('t-u01').lessons,
        't-u01.test': failedTest,
        ...lessonsDone('t-u02', [...lessons, 'rev']).lessons,
      },
    });
    await open('/lesson/t-u02.test', storageOf(progress));
    await userEvent.click(await screen.findByRole('button', { name: 'Começar o teste' }));
    for (let i = 0; i < 5; i++) await answer();
    expect(heading('Passaste no teste')).toBeInTheDocument();
    expect(await next()).toHaveAccessibleName('A seguir: Teste da unidade 1');
    expect(await next()).toHaveAttribute('href', '/lesson/t-u01.test');
  });

  it('dentro da mesma unidade, chega dizer o que é', async () => {
    await open('/lesson/t-u01.rev', storageOf(progressWith([], lessonsDone('t-u01', lessons))));
    await screen.findByRole('progressbar');
    for (let i = 0; i < 4; i++) await answer();
    expect(heading('Revisão terminada')).toBeInTheDocument();
    expect(await next()).toHaveAccessibleName('A seguir: Teste');
  });
});

describe('palavra sem exercício no curso', () => {
  /** Uma palavra que só apareceu em exercícios de falar, que não servem para a revisão. */
  const speakingOnly = {
    ...first,
    vocab: first.vocab.map((item) =>
      item.id === 't-u01.v.l1-1'
        ? { ...item, target: 'cu plăcere', translations: ['de nada'] }
        : item,
    ),
    exercises: first.exercises.map((exercise) =>
      exercise.trains.vocab.includes('t-u01.v.l1-1')
        ? {
            id: exercise.id,
            type: 'speaking' as const,
            trains: exercise.trains,
            explanation: exercise.explanation,
            phrase: { target: 'Cu plăcere!', source: 'De nada!' },
            alternatives: [],
          }
        : exercise,
    ),
  };

  it('pede-a com a primeira letra e um traço por letra, e o relatório aponta para a palavra', async () => {
    const progress = {
      ...studied([], 0),
      lessons: {
        't-u01.l1': {
          doneAt: 1000,
          bestScore: 1,
          runs: 1,
          recorded: { startedAt: 1000, entries: 9, isFinished: true },
        },
      },
      answers: { 't-u01.v.l1-1': [[Math.floor((NOW - 4 * DAY) / 1000), 3]] },
    };
    await renderApp('/lesson/daily-review', storageOf(progress), { units: [speakingOnly] });
    expect(await screen.findByRole('heading', { name: 'Escreve em romeno.' })).toBeVisible();
    expect(screen.getByText('de nada')).toHaveAttribute('lang', 'pt-PT');
    expect(screen.getByRole('textbox', { name: 'A tua resposta' })).toHaveAccessibleDescription(
      '1.ª palavra: começa por c e tem 2 letras. 2.ª palavra: começa por p e tem 7 letras.',
    );
    const letters = screen.getAllByText(/^[cp]$/, { selector: '[aria-hidden] *' });
    expect(letters.map((letter) => letter.lang)).toEqual(['ro', 'ro']);
    // Um traço por cada letra que falta.
    expect(letters.map((letter) => letter.parentElement?.childElementCount)).toEqual([2, 7]);

    const report = () =>
      new URL(screen.getByRole<HTMLAnchorElement>('link', { name: 'Reportar erro' }).href)
        .searchParams;
    expect(report().get('item')).toBe('t-u01.v.l1-1');
    expect(report().get('texto')).toContain('cu plăcere');

    await userEvent.type(screen.getByRole('textbox'), 'cu placere');
    await press('Verificar');
    expect(screen.getByText('Quase certo.')).toBeVisible();
    expect(screen.getByText(/^Falta o arco/)).toHaveTextContent('por cima do «a»: «ă».');
    await press('Continuar');
    expect(heading('Revisão terminada')).toBeInTheDocument();
    expect(screen.getByText('cu plăcere').closest('[lang]')).toHaveAttribute('lang', 'ro');
  });
});
