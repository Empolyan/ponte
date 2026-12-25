import { describe, expect, it } from 'vitest';
import type { ExerciseResponse } from '../answers/gradeExercise.ts';
import { planSession } from '../session/plan.ts';
import { answerStep, continueSession, skipStep, startSession } from '../session/session.ts';
import { asVersion1 } from '../testing/course.ts';
import { languages, unit } from '../testing/fixtures.ts';
import { lessonStates, unitSequence } from './path.ts';
import {
  emptyProgress,
  itemHistory,
  progressSchema,
  readProgress,
  recordSession,
  type Progress,
} from './progress.ts';

const T0 = Date.UTC(2026, 0, 5, 20, 0, 0);
const DAY = 86_400_000;
const timeZone = 'Europe/Lisbon';
const empty = emptyProgress('ro-pt-pt');

const plan = (id: string) => {
  const found = planSession(unit, id, languages);
  if (!found) throw new Error(id);
  return found;
};
const option = (id: string): ExerciseResponse => ({ type: 'chooseForm', option: id });

/** Faz uma sessão só com exercícios, um minuto cada. */
function run(id: string, responses: ExerciseResponse[], now = T0) {
  const p = plan(id);
  let session = startSession(p, { now, seed: 1 });
  for (const [i, response] of responses.entries()) {
    const at = now + (i + 1) * 60_000;
    session = continueSession(answerStep(session, p, response, at).session, p, at);
  }
  return session;
}
const record = (progress: Progress, id: string, responses: ExerciseResponse[], now = T0) =>
  recordSession(progress, run(id, responses, now), plan(id), timeZone);

describe('recordSession', () => {
  it('guarda a lição, o tempo e as respostas por item', () => {
    const progress = record(empty, 'l.3', [option('un')]);
    expect(progress.lessons['l.3']).toMatchObject({
      doneAt: T0 / 1000 + 60,
      bestScore: 1,
      runs: 1,
    });
    expect(progress.seconds).toEqual({ '2026-01-05': 60 });
    expect(itemHistory(progress, 't.v.frate')).toEqual([{ at: T0 + 60_000, result: 'correct' }]);
    expect(itemHistory(progress, 't.v.nada')).toEqual([]);
    expect(progressSchema.parse(JSON.parse(JSON.stringify(progress)))).toEqual(progress);
    expect(empty).toEqual(emptyProgress('ro-pt-pt'));
  });

  it('juntar a mesma sessão outra vez não muda nada', () => {
    const progress = record(empty, 'l.3', [option('un')]);
    expect(record(progress, 'l.3', [option('un')])).toEqual(progress);
  });

  it('pode juntar-se a meio: o resto entra depois, cada parte no seu dia', () => {
    const p = plan('l.1');
    let session = continueSession(startSession(p, { now: T0, seed: 1 }), p, T0 + 30_000);
    const half = recordSession(empty, session, p, timeZone);
    expect(half.seconds).toEqual({ '2026-01-05': 30 });
    expect(half.lessons['l.1']).toMatchObject({ doneAt: null, bestScore: null, runs: 0 });

    const later = T0 + DAY;
    session = { ...session, clock: later };
    session = continueSession(answerStep(session, p, option('un'), later + 40_000).session, p, 0);
    const both = recordSession(half, session, p, timeZone);
    expect(both.seconds).toEqual({ '2026-01-05': 30, '2026-01-06': 40 });
    expect(both).toEqual(recordSession(empty, session, p, timeZone));
  });

  it('juntar antes do último «continuar» não perde o fim da lição', () => {
    const p = plan('l.3');
    const { session } = answerStep(startSession(p, { now: T0, seed: 1 }), p, option('un'), T0);
    const before = recordSession(empty, session, p, timeZone);
    expect(before.lessons['l.3']?.doneAt).toBeNull();
    const after = recordSession(before, continueSession(session, p, T0), p, timeZone);
    expect(after.lessons['l.3']?.doneAt).toBe(T0 / 1000);
    expect(itemHistory(after, 't.v.frate')).toHaveLength(1);
  });

  it('repetir a lição guarda o melhor resultado e a primeira data', () => {
    let progress = record(empty, 'l.3', [option('un')]);
    progress = record(progress, 'l.3', [option('o'), option('un')], T0 + DAY);
    expect(progress.lessons['l.3']).toMatchObject({
      doneAt: T0 / 1000 + 60,
      bestScore: 1,
      runs: 2,
    });
    // A repetição logo a seguir ao erro não entra: não mede a memória.
    expect(itemHistory(progress, 't.v.frate').map(({ result }) => result)).toEqual([
      'correct',
      'wrong',
    ]);
    expect(progress.exercises).toEqual({ total: 2, right: 1 });
    // Uma sessão mais antiga do que a última já não conta.
    expect(record(progress, 'l.3', [option('un')])).toBe(progress);
  });

  it('nos pares, cada palavra leva o seu resultado e a gramática o global', () => {
    const progress = record(empty, 'l.2', [
      {
        type: 'matchPairs',
        matches: [
          { target: 'frate', source: 'irmã' },
          { target: 'frate', source: 'irmão' },
          { target: 'soră', source: 'irmã' },
          { target: 'mamă', source: 'mãe' },
        ],
      },
    ]);
    const last = (id: string) => itemHistory(progress, id)[0]?.result;
    expect(['t.v.frate', 't.v.sora', 't.v.mama', 't.g.un-o'].map(last)).toEqual([
      'wrong',
      'correct',
      'correct',
      'wrong',
    ]);
  });

  it('um exercício saltado não conta como treino', () => {
    const p = plan('l.1');
    let session = continueSession(startSession(p, { now: T0, seed: 1 }), p, T0);
    session = continueSession(answerStep(session, p, option('un'), T0).session, p, T0);
    session = skipStep(continueSession(session, p, T0), p, T0);
    expect(itemHistory(recordSession(empty, session, p, timeZone), 't.v.frate')).toHaveLength(1);
  });

  it('um ano de uso cabe em menos de 1,5 MB', () => {
    // 365 dias × 40 exercícios × 4 itens cada, em 2000 itens.
    const answers: Progress['answers'] = {};
    for (let i = 0; i < 365 * 40 * 4; i++) {
      (answers[`a1-u01.v.palavra-${i % 2000}`] ??= []).push([T0 / 1000 + i * 540, 3]);
    }
    const json = JSON.stringify({ ...empty, answers });
    expect(json.length).toBeLessThan(1_500_000);
    expect(readProgress(JSON.parse(json)).status).toBe('ok');
  });
});

describe('readProgress', () => {
  it('distingue vazio, estragado e feito por uma versão mais recente', () => {
    expect(readProgress(undefined)).toEqual({ status: 'empty' });
    expect(readProgress(null)).toEqual({ status: 'empty' });
    expect(readProgress(empty)).toEqual({ status: 'ok', progress: empty });
    expect(readProgress({ ...empty, version: 3, extra: 1 })).toEqual({ status: 'newer' });
    for (const bad of ['x', {}, { ...empty, seconds: { ontem: 3 } }, { ...empty, version: 0 }]) {
      expect(readProgress(bad)).toEqual({ status: 'invalid' });
    }
  });
});

describe('versão 1', () => {
  // Tal como está guardado em dispositivos reais.
  const v1 = {
    version: 1,
    courseId: 'ro-pt-pt',
    lessons: {
      'a1-u01.l1': {
        doneAt: 1_767_643_800,
        bestScore: 0.9,
        runs: 2,
        recorded: { startedAt: 1_767_643_200_000, entries: 20, isFinished: true },
      },
    },
    exercises: { total: 12, right: 11 },
    seconds: { '2026-01-05': 600, '2026-01-06': 300 },
    answers: {
      'a1-u01.v.da': [[1_767_643_300, 3]],
      'a1-u01.v.nu': [
        [1_767_643_250, 1],
        [1_767_729_600, 3],
      ],
    },
  };

  it('migra sem perder nada e sempre da mesma maneira', () => {
    const read = readProgress(structuredClone(v1));
    expect(read).toEqual({
      status: 'ok',
      progress: {
        ...v1,
        version: 2,
        sessions: { 'v1-1767643250': { seconds: v1.seconds, total: 12, right: 11 } },
        practiced: {},
        reviewedOn: null,
      },
    });
    if (read.status !== 'ok') return;
    expect(progressSchema.parse(read.progress)).toEqual(read.progress);
    // Estudar mais na versão 1 não muda a chave.
    const more = { ...v1, answers: { ...v1.answers, 'a1-u01.v.pa': [[1_767_800_000, 2]] } };
    const again = readProgress(more);
    expect(again.status === 'ok' && Object.keys(again.progress.sessions)).toEqual([
      'v1-1767643250',
    ]);
  });

  it('migra um progresso vazio, ou só com passos vistos', () => {
    const none = {
      ...v1,
      lessons: {},
      exercises: { total: 0, right: 0 },
      seconds: {},
      answers: {},
    };
    expect(readProgress(none)).toEqual({ status: 'ok', progress: empty });
    const seen = readProgress({ ...none, lessons: v1.lessons, seconds: v1.seconds });
    expect(seen.status === 'ok' && Object.keys(seen.progress.sessions)).toEqual(['v1-1767643200']);
  });

  it('continua uma lição que ficou a meio na versão 1', () => {
    const p = plan('l.1');
    let session = continueSession(startSession(p, { now: T0, seed: 1 }), p, T0 + 30_000);
    const migrated = readProgress(asVersion1(recordSession(empty, session, p, timeZone)));
    if (migrated.status !== 'ok') throw new Error(migrated.status);
    session = answerStep(session, p, option('un'), T0 + 50_000).session;
    const after = recordSession(migrated.progress, session, p, timeZone);
    expect(after.seconds).toEqual({ '2026-01-05': 50 });
    expect(after.sessions[String(T0)]).toEqual({
      seconds: { '2026-01-05': 20 },
      total: 1,
      right: 1,
    });
  });
});

describe('origem dos totais e exercícios recentes', () => {
  it('cada sessão guarda o que somou', () => {
    const progress = record(record(empty, 'l.3', [option('un')]), 'l.4', [option('o')], T0 + DAY);
    expect(progress.sessions).toEqual({
      [T0]: { seconds: { '2026-01-05': 60 }, total: 1, right: 1 },
      [T0 + DAY]: { seconds: { '2026-01-06': 60 }, total: 1, right: 0 },
    });
  });

  it('esquece os exercícios de há mais de quatro semanas', () => {
    let progress = record(empty, 'l.3', [option('un')]);
    expect(progress.practiced).toEqual({ 'e.4': T0 / 1000 + 60 });
    progress = record(progress, 'l.4', [option('un')], T0 + 27 * DAY);
    expect(Object.keys(progress.practiced)).toEqual(['e.4', 'e.5']);
    progress = record(progress, 'l.4', [option('un')], T0 + 29 * DAY);
    expect(Object.keys(progress.practiced)).toEqual(['e.5']);
  });
});

describe('lições abertas', () => {
  const states = (progress: Progress, ids = unitSequence(unit)) =>
    lessonStates(ids, progress).map(({ state }) => state);

  it('segue a ordem: lições, revisão e teste', () => {
    expect(unitSequence(unit)).toEqual(['l.1', 'l.2', 'l.3', 'l.4', 'l.review', 't.test']);
    expect(states(empty)).toEqual(['open', 'locked', 'locked', 'locked', 'locked', 'locked']);
  });

  it('a seguinte abre quando a anterior acaba', () => {
    const progress = record(empty, 'l.3', [option('un')]);
    expect(states(progress, ['l.3', 'l.4', 'l.review'])).toEqual(['done', 'open', 'locked']);
  });

  it('uma lição nova no meio não fecha o que já estava aberto', () => {
    const progress = record(empty, 'l.3', [option('un')]);
    expect(states(progress, ['nova', 'l.3', 'l.4', 'l.review'])).toEqual([
      'open',
      'done',
      'open',
      'locked',
    ]);
  });

  it('o teste só fica feito quando passa, mas falhar não tranca o que vem a seguir', () => {
    const answers = (...ids: string[]) => ids.map(option);
    let progress = record(empty, 't.test', answers('un', 'o', 'o', 'o', 'un'));
    expect(progress.lessons['t.test']).toMatchObject({ doneAt: null, bestScore: 0.4, runs: 1 });
    expect(states(progress, ['t.test', 'l.3'])).toEqual(['open', 'open']);
    progress = record(progress, 't.test', answers('un', 'un', 'un', 'un', 'o'), T0 + DAY);
    expect(states(progress, ['t.test', 'l.3'])).toEqual(['done', 'open']);
  });
});
