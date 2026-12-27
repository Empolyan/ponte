import { describe, expect, it } from 'vitest';
import type { ExerciseResponse } from '../answers/gradeExercise.ts';
import { languages, unit } from '../testing/fixtures.ts';
import { planSession, type SessionPlan } from './plan.ts';
import {
  answerStep,
  continueSession,
  currentStep,
  isFinished,
  MAX_ATTEMPTS,
  resumeSession,
  sessionProgress,
  skipStep,
  startSession,
  summarizeSession,
  type Session,
} from './session.ts';
import { trainedItems } from './trainedItems.ts';

const T0 = Date.UTC(2026, 0, 5, 20, 0, 0);
const plan = (id: string, from = unit): SessionPlan => {
  const found = planSession(from, id, languages);
  if (!found) throw new Error(id);
  return found;
};
const start = (id: string, seed = 1) => startSession(plan(id), { now: T0, seed });

const right: ExerciseResponse = { type: 'chooseForm', option: 'un' };
const wrong: ExerciseResponse = { type: 'chooseForm', option: 'o' };
const dictation = (text: string): ExerciseResponse => ({ type: 'dictation', text });

/** Responde e segue para o passo seguinte. */
const reply = (session: Session, of: SessionPlan, response: ExerciseResponse, now = T0) =>
  continueSession(answerStep(session, of, response, now).session, of, now);
const stepId = (session: Session, of: SessionPlan) => currentStep(session, of)?.step.id;

describe('planSession', () => {
  it('encontra lições, revisão e teste', () => {
    expect(plan('l.1').steps.map(({ id }) => id)).toEqual([
      's.v',
      's.e.1',
      's.g',
      's.e.dict',
      's.e.2',
    ]);
    expect([plan('l.1').kind, plan('l.review').kind, plan('t.test').kind]).toEqual([
      'lesson',
      'review',
      'test',
    ]);
    expect(plan('t.test')).toMatchObject({ passingScore: 0.7 });
    expect(planSession(unit, 'nada', languages)).toBeNull();
  });
});

describe('percorrer uma lição', () => {
  const p = plan('l.1');

  it('avança pelos passos, avalia e termina', () => {
    let session = start('l.1');
    expect(currentStep(session, p)).toEqual({
      type: 'content',
      step: { id: 's.v', type: 'vocab', items: ['t.v.frate', 't.v.sora', 't.v.mama'] },
    });
    expect(sessionProgress(session)).toEqual({ done: 0, total: 5 });

    session = continueSession(session, p, T0);
    expect(currentStep(session, p)).toMatchObject({
      type: 'exercise',
      attempt: 1,
      isAnswered: false,
      exercise: { id: 'e.1' },
    });
    const answered = answerStep(session, p, right, T0);
    expect(answered.grade.result).toBe('correct');
    expect(currentStep(answered.session, p)).toMatchObject({ isAnswered: true });
    expect(sessionProgress(answered.session)).toEqual({ done: 2, total: 5 });

    session = continueSession(answered.session, p, T0);
    session = continueSession(session, p, T0);
    session = reply(session, p, dictation('am un frate si o soră'));
    session = reply(session, p, right);
    expect(isFinished(session)).toBe(true);
    expect(currentStep(session, p)).toBeNull();
    expect(sessionProgress(session)).toEqual({ done: 5, total: 5 });
    expect(summarizeSession(session, p)).toMatchObject({
      total: 3,
      correct: 2,
      almost: 1,
      wrong: 0,
      skipped: 0,
      score: 1,
      isPassed: null,
      toReview: [
        { exercise: { id: 'e.dict' }, result: 'almost', fields: ['almost'], isRecovered: false },
      ],
    });
  });

  it('não altera a sessão recebida, não avança sem resposta e ignora a segunda resposta', () => {
    const session = continueSession(start('l.1'), p, T0);
    const before = structuredClone(session);
    expect(continueSession(session, p, T0)).toBe(session);
    const { session: answered } = answerStep(session, p, wrong, T0);
    expect(session).toEqual(before);
    expect(answerStep(answered, p, right, T0).session).toBe(answered);
  });

  it('recusa uma resposta onde não há exercício', () => {
    expect(() => answerStep(start('l.1'), p, right, T0)).toThrow('não é um exercício');
  });

  it('repete os errados no fim, até ao limite', () => {
    let session = continueSession(start('l.1'), p, T0);
    session = reply(session, p, wrong);
    expect(sessionProgress(session)).toEqual({ done: 2, total: 6 });
    session = continueSession(session, p, T0);
    session = reply(session, p, dictation('Am un frate și o soră'));
    session = reply(session, p, right);
    for (let attempt = 2; attempt <= MAX_ATTEMPTS; attempt++) {
      expect(currentStep(session, p)).toMatchObject({ step: { id: 's.e.1' }, attempt });
      session = reply(session, p, wrong);
    }
    expect(isFinished(session)).toBe(true);
    expect(summarizeSession(session, p)).toMatchObject({ correct: 2, wrong: 1, score: 2 / 3 });
  });

  it('acertar na repetição recupera, mas não conta como certa à primeira', () => {
    const l3 = plan('l.3');
    let session = reply(start('l.3'), l3, wrong);
    session = reply(session, l3, right);
    expect(isFinished(session)).toBe(true);
    expect(summarizeSession(session, l3)).toMatchObject({
      correct: 0,
      wrong: 1,
      score: 0,
      toReview: [{ result: 'wrong', isRecovered: true }],
    });
  });

  it('o progresso nunca anda para trás', () => {
    let session = start('l.1');
    let last = 0;
    while (!isFinished(session)) {
      const current = currentStep(session, p);
      if (current?.type === 'exercise') {
        const response = current.exercise.type === 'dictation' ? dictation('nu') : wrong;
        session = answerStep(session, p, response, T0).session;
      }
      session = continueSession(session, p, T0);
      const { done, total } = sessionProgress(session);
      expect(done / total).toBeGreaterThanOrEqual(last);
      last = done / total;
    }
    expect(last).toBe(1);
  });
});

describe('saltar', () => {
  const p = plan('l.1');

  it('só salta ouvir e falar, sem contar como erro', () => {
    let session = continueSession(start('l.1'), p, T0);
    expect(currentStep(session, p)).toMatchObject({ canSkip: false });
    expect(skipStep(session, p, T0)).toBe(session);
    session = continueSession(reply(session, p, right), p, T0);
    expect(currentStep(session, p)).toMatchObject({ canSkip: true });
    session = reply(skipStep(session, p, T0), p, right);
    expect(isFinished(session)).toBe(true);
    expect(summarizeSession(session, p)).toMatchObject({
      total: 2,
      correct: 2,
      skipped: 1,
      score: 1,
      toReview: [],
    });
  });
});

describe('teste da unidade', () => {
  const p = plan('t.test');
  const run = (...responses: ExerciseResponse[]) =>
    responses.reduce((session, response) => reply(session, p, response), start('t.test'));

  it('não repete erros e passa com a nota pedida', () => {
    const passed = run(right, right, wrong, right, right);
    expect(isFinished(passed)).toBe(true);
    expect(summarizeSession(passed, p)).toMatchObject({ score: 0.8, isPassed: true });
    const failed = run(right, right, wrong, right, wrong);
    expect(summarizeSession(failed, p)).toMatchObject({ score: 0.6, isPassed: false });
  });

  it('a meio ainda não há resultado', () => {
    expect(summarizeSession(run(right), p).isPassed).toBeNull();
  });
});

describe('baralhar', () => {
  const arrange = (id: string, seed: number) => {
    const current = currentStep(start(id, seed), plan(id));
    if (current?.type !== 'exercise') throw new Error('sem exercício');
    return current;
  };

  it('a mesma semente dá a mesma ordem; outra pode dar outra', () => {
    expect(arrange('l.3', 7)).toEqual(arrange('l.3', 7));
    const orders = [1, 2, 3, 4, 5, 6, 7, 8].map((seed) => {
      const { exercise } = arrange('l.3', seed);
      return exercise.type === 'chooseForm' && exercise.options.map(({ id }) => id).join();
    });
    expect(new Set(orders).size).toBeGreaterThan(1);
  });

  it('os pares vêm em duas colunas que nunca estão alinhadas', () => {
    for (let seed = 0; seed < 30; seed++) {
      const { exercise, columns } = arrange('l.2', seed);
      if (exercise.type !== 'matchPairs' || !columns) throw new Error('sem colunas');
      expect(columns.targets.toSorted()).toEqual(['frate', 'mamă', 'soră']);
      const aligned = columns.targets.every((target, i) =>
        exercise.pairs.some((pair) => pair.target === target && pair.source === columns.sources[i]),
      );
      expect(aligned).toBe(false);
    }
  });
});

describe('guardar e retomar', () => {
  const p = plan('l.1');
  const save = (session: Session): unknown => JSON.parse(JSON.stringify(session));
  const options = { now: T0 + 86_400_000, seed: 9 };

  it('retoma no mesmo passo, sem contar o tempo parado', () => {
    const session = continueSession(start('l.1'), p, T0 + 10_000);
    const resumed = resumeSession(save(session), p, options);
    expect(resumed.isResumed).toBe(true);
    expect(resumed.session).toEqual({ ...session, clock: options.now });
    const next = answerStep(resumed.session, p, right, options.now + 5000).session;
    expect(summarizeSession(next, p).seconds).toBe(15);
  });

  it('se já tinha respondido, segue para o passo seguinte', () => {
    const { session } = answerStep(continueSession(start('l.1'), p, T0), p, right, T0);
    expect(stepId(resumeSession(save(session), p, options).session, p)).toBe('s.g');
  });

  it('recomeça se o conteúdo mudou, se estiver estragada, acabada ou for de outra lição', () => {
    const session = continueSession(start('l.1'), p, T0);
    const changed = structuredClone(unit);
    const exercise = changed.exercises.find(({ id }) => id === 'e.2');
    if (exercise?.type === 'chooseForm') exercise.template = '{1} frate!';
    const fresh = startSession(p, options);
    expect(resumeSession(save(session), plan('l.1', changed), options)).toMatchObject({
      isResumed: false,
      session: { position: 0 },
    });
    const l3 = plan('l.3');
    const finished = reply(start('l.3'), l3, right);
    expect(resumeSession(save(finished), l3, options).isResumed).toBe(false);
    for (const saved of [
      undefined,
      null,
      'x',
      {},
      { ...session, version: 2 },
      { ...session, position: 99 },
      { ...session, queue: ['s.nada'] },
      { ...session, log: [] },
      finished,
    ]) {
      expect(resumeSession(saved, p, options)).toEqual({ session: fresh, isResumed: false });
    }
  });
});

describe('tempo de estudo', () => {
  it('limita as pausas longas e ignora um relógio que anda para trás', () => {
    const p = plan('l.1');
    let session = continueSession(start('l.1'), p, T0 + 3_600_000);
    expect(summarizeSession(session, p).seconds).toBe(180);
    session = answerStep(session, p, right, T0).session;
    expect(summarizeSession(session, p).seconds).toBe(180);
  });
});

it('falar sem ser percebido não conta como erro, não volta e fica fora do resumo', () => {
  const p = plan('l.1', {
    ...unit,
    exercises: unit.exercises.map((exercise) =>
      exercise.type === 'dictation' ? { ...exercise, type: 'speaking' as const } : exercise,
    ),
  });
  let session = startSession(p, { now: T0, seed: 1 });
  while (stepId(session, p) !== 's.e.dict') {
    const isExercise = currentStep(session, p)?.type === 'exercise';
    session = isExercise ? reply(session, p, right) : continueSession(session, p, T0);
  }
  const before = summarizeSession(session, p);
  const { grade, session: next } = answerStep(
    session,
    p,
    { type: 'speaking', transcripts: ['outra coisa'] },
    T0,
  );
  expect(grade.result).toBe('wrong');
  expect(next.queue).toEqual(session.queue);
  expect(summarizeSession(next, p)).toEqual(before);
});

describe('escrever um texto', () => {
  const writing = {
    id: 'e.4',
    type: 'freeWriting' as const,
    trains: { vocab: ['t.v.frate'], grammar: [] },
    explanation: 'Porque sim.',
    prompt: 'Escreve.',
    minWords: 1,
    maxWords: 9,
    modelAnswer: { target: 'Un frate.', source: 'Um irmão.' },
    checklist: ['Um', 'Dois'],
  };
  const p = plan('l.3', {
    ...unit,
    exercises: unit.exercises.map((exercise) => (exercise.id === 'e.4' ? writing : exercise)),
  });
  const write = (minutes: number) => {
    const session = startSession(p, { now: T0, seed: 1 });
    return answerStep(session, p, { type: 'freeWriting', text: 'xyz' }, T0 + minutes * 60_000)
      .session;
  };

  it('fica como visto: não conta para a nota nem para a memória, e não volta', () => {
    const session = continueSession(write(1), p, T0);
    expect(isFinished(session)).toBe(true);
    expect(session.log[0]).toMatchObject({ outcome: 'seen' });
    expect(session.log.flatMap((entry) => trainedItems(entry, p))).toEqual([]);
    expect(summarizeSession(session, p)).toMatchObject({ total: 0, score: null, toReview: [] });
  });

  it('demora mais do que os outros: o tempo a escrever conta como estudo', () => {
    expect(summarizeSession(write(8), p).seconds).toBe(480);
    expect(summarizeSession(write(60), p).seconds).toBe(900);
  });
});

it('ler um texto: as opções vêm baralhadas', () => {
  const reading = {
    id: 'e.4',
    type: 'reading' as const,
    trains: { vocab: ['t.v.frate'], grammar: [] },
    explanation: 'Porque sim.',
    title: 'Texto',
    paragraphs: [{ target: 'Un frate.', source: 'Um irmão.' }],
    questions: [
      {
        id: 'q',
        question: 'Quem?',
        questionSide: 'source' as const,
        optionsSide: 'source' as const,
        options: ['a', 'b', 'c', 'd'].map((id) => ({ id, text: id, correct: id === 'a' })),
      },
    ],
  };
  const p = plan('l.3', {
    ...unit,
    exercises: unit.exercises.map((exercise) => (exercise.id === 'e.4' ? reading : exercise)),
  });
  const orders = Array.from({ length: 8 }, (_, seed) => {
    const current = currentStep(startSession(p, { now: T0, seed }), p);
    const exercise = current?.type === 'exercise' ? current.exercise : undefined;
    return (
      exercise?.type === 'reading' && exercise.questions[0]?.options.map(({ id }) => id).join()
    );
  });
  expect(new Set(orders).size).toBeGreaterThan(1);
});
