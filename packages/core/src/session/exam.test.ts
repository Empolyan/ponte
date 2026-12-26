import { describe, expect, it } from 'vitest';
import type { SupportedExercise } from '../answers/gradeExercise.ts';
import { makeExam, makeUnit, respond } from '../testing/course.ts';
import { languages } from '../testing/fixtures.ts';
import { planExam, summarizeExam } from './exam.ts';
import { planSession } from './plan.ts';
import {
  answerStep,
  continueSession,
  currentStep,
  isFinished,
  finishedSession,
  resumeSession,
  skipStep,
  startSession,
  summarizeSession,
  type Session,
} from './session.ts';

const T0 = Date.UTC(2026, 0, 5, 20);
const units = [makeUnit(1), makeUnit(2)];
const exam = makeExam();
const plan = planExam(exam, units, languages);
const ex = (number: number) => `a1.exam.ex.${String(number).padStart(3, '0')}`;

type Reply = 'right' | 'wrong' | 'skip';

/** Faz o exame, ou só os primeiros `count` exercícios. */
function take(replyTo: (exercise: SupportedExercise) => Reply, count = Infinity): Session {
  let session = startSession(plan, { now: T0, seed: 1 });
  for (let i = 0; i < count && !isFinished(session); i++) session = step(session, replyTo);
  return session;
}
function step(session: Session, replyTo: (exercise: SupportedExercise) => Reply): Session {
  const current = currentStep(session, plan);
  if (current?.type !== 'exercise') throw new Error('sem exercício');
  const reply = replyTo(current.exercise);
  if (reply === 'skip') return skipStep(session, plan, T0);
  const response = respond(current.exercise, reply === 'right');
  return continueSession(answerStep(session, plan, response, T0).session, plan, T0);
}
const missing =
  (...numbers: number[]) =>
  ({ id }: SupportedExercise): Reply =>
    numbers.map(ex).includes(id) ? 'wrong' : 'right';
const without =
  (...types: SupportedExercise['type'][]) =>
  ({ type }: SupportedExercise): Reply =>
    types.includes(type) ? 'skip' : 'right';
const result = (session: Session) => {
  const found = summarizeExam(session, plan);
  if (!found) throw new Error('não é um exame');
  return found;
};
const partOf = (session: Session, skill: string) =>
  result(session).parts.find((part) => part.skill === skill);

describe('planExam', () => {
  it('porta-se como um teste, com os exercícios pela ordem das partes', () => {
    expect(plan).toMatchObject({ id: 'a1.exam', kind: 'test', passingScore: 0.7 });
    expect(plan.steps).toHaveLength(11);
    expect(plan.steps.map(({ id }) => id)).toEqual(plan.steps.map((_, i) => ex(i + 1)));
  });

  it('as lições, as revisões e os testes não têm partes', () => {
    const [unit] = units;
    const test = unit && planSession(unit, unit.test.id, languages);
    if (!test) throw new Error('sem teste');
    expect(test.exam).toBeNull();
    expect(summarizeExam(startSession(test, { now: T0, seed: 1 }), test)).toBeNull();
  });
});

describe('fazer o exame', () => {
  it('não repete os erros e passa com a nota pedida', () => {
    const passed = take(missing(1, 6, 8));
    expect(passed.log).toHaveLength(11);
    expect(summarizeSession(passed, plan)).toMatchObject({
      total: 10,
      correct: 7,
      wrong: 3,
      score: 0.7,
      isPassed: true,
    });
    expect(summarizeSession(take(missing(1, 6, 8, 9)), plan)).toMatchObject({
      score: 0.6,
      isPassed: false,
    });
  });

  it('retoma onde ficou e recomeça se o conteúdo mudar', () => {
    const half = JSON.parse(JSON.stringify(take(missing(2), 5))) as unknown;
    const options = { now: T0 + 86_400_000, seed: 9 };
    const { session, isResumed } = resumeSession(half, plan, options);
    expect(isResumed).toBe(true);
    expect(currentStep(session, plan)?.step.id).toBe(ex(6));
    let rest = session;
    while (!isFinished(rest)) rest = step(rest, missing());
    expect(summarizeSession(rest, plan)).toMatchObject({ total: 10, correct: 9, wrong: 1 });

    const changed = makeExam();
    changed.sections[1]?.exercises.pop();
    const other = planExam(changed, units, languages);
    expect(resumeSession(half, other, options).isResumed).toBe(false);
  });

  it('o último resultado volta a ver-se, se o exame for o mesmo', () => {
    const done = take(missing(2));
    const saved: unknown = JSON.parse(JSON.stringify(done));
    expect(finishedSession(saved, plan)).toEqual(done);
    expect(finishedSession(take(missing(), 5), plan)).toBeNull();
    expect(finishedSession(undefined, plan)).toBeNull();
    const changed = makeExam();
    changed.sections[1]?.exercises.pop();
    expect(finishedSession(saved, planExam(changed, units, languages))).toBeNull();
  });

  it('a meio ainda não há resultado', () => {
    expect(summarizeSession(take(missing(), 5), plan).isPassed).toBeNull();
  });
});

describe('resultado por partes', () => {
  it('dá certas e total de cada uma, pela ordem', () => {
    const { parts } = result(take(missing(1, 6, 8)));
    expect(parts.map(({ skill, correct, total }) => [skill, correct, total])).toEqual([
      ['listening', 1, 2],
      ['reading', 2, 2],
      ['vocabularyGrammar', 2, 3],
      ['writing', 2, 3],
      ['speaking', 1, 1],
    ]);
    expect(parts.map(({ isGraded }) => isGraded)).toEqual([true, true, true, true, false]);
    expect(parts.every(({ isDone }) => isDone)).toBe(true);
  });

  it('sem poder ouvir, essa parte fica por fazer e não conta como falhada', () => {
    const session = take(without('listening', 'dictation'));
    expect(partOf(session, 'listening')).toEqual({
      skill: 'listening',
      isGraded: true,
      isDone: false,
      total: 0,
      correct: 0,
      almost: 0,
      wrong: 0,
      skipped: 2,
      unheard: 0,
      score: null,
    });
    // O ditado de «Escrever» também se salta, mas o resto da parte conta.
    expect(partOf(session, 'writing')).toMatchObject({ isDone: true, total: 2, skipped: 1 });
    expect(summarizeSession(session, plan)).toMatchObject({
      total: 7,
      skipped: 3,
      score: 1,
      isPassed: true,
    });
  });

  it('saltar só alguns de ouvir deixa a parte feita', () => {
    const session = take(({ id }) => (id === ex(1) ? 'skip' : 'right'));
    expect(partOf(session, 'listening')).toMatchObject({ isDone: true, total: 1, skipped: 1 });
  });

  it('falar não conta para a nota: nem certo, nem saltado, nem sem ser percebido', () => {
    const fails = [1, 3, 5, 8];
    const speak = (reply: Reply) =>
      take((exercise) => (exercise.type === 'speaking' ? reply : missing(...fails)(exercise)));
    for (const reply of ['right', 'wrong', 'skip'] as const) {
      expect(summarizeSession(speak(reply), plan)).toMatchObject({
        total: 10,
        skipped: 0,
        score: 0.6,
        isPassed: false,
      });
    }
    expect(partOf(speak('right'), 'speaking')).toMatchObject({ isDone: true, correct: 1 });
    // Tentou, mas não se percebeu: está feita, sem nada para mostrar como erro.
    expect(partOf(speak('wrong'), 'speaking')).toMatchObject({
      isDone: true,
      total: 0,
      wrong: 0,
      unheard: 1,
    });
    expect(partOf(speak('skip'), 'speaking')).toMatchObject({ isDone: false, skipped: 1 });
  });

  it('só com falar respondido não há nota', () => {
    const none = take(({ type }) => (type === 'speaking' ? 'right' : 'wrong'));
    expect(summarizeSession(none, plan)).toMatchObject({ score: 0, isPassed: false });
    const onlySpeaking = planExam(
      { ...exam, sections: exam.sections.filter(({ skill }) => skill === 'speaking') },
      units,
      languages,
    );
    const session = answerStep(
      startSession(onlySpeaking, { now: T0, seed: 1 }),
      onlySpeaking,
      { type: 'speaking', transcripts: [`${units[1]?.vocab[0]?.target ?? ''}!`] },
      T0,
    ).session;
    expect(
      summarizeSession(continueSession(session, onlySpeaking, T0), onlySpeaking),
    ).toMatchObject({ score: null, isPassed: false });
  });
});

describe('unidades a rever', () => {
  const toReview = (replyTo: (exercise: SupportedExercise) => Reply) =>
    result(take(replyTo)).unitsToReview.map(({ unit, items }) => [unit, items.length]);

  it('primeiro as que têm mais itens falhados', () => {
    // 6 treina uma palavra e uma nota da unidade 2; 7 treina uma palavra da unidade 1.
    expect(toReview(missing(6, 7))).toEqual([
      ['t-u02', 2],
      ['t-u01', 1],
    ]);
    // Em empate, a ordem do curso.
    expect(toReview(missing(4, 7))).toEqual([
      ['t-u01', 1],
      ['t-u02', 1],
    ]);
  });

  it('falhar duas vezes a mesma palavra conta uma vez', () => {
    expect(toReview(missing(7, 10))).toEqual([['t-u01', 1]]);
  });

  it('nada a rever sem erros; saltar e «quase» não contam', () => {
    expect(toReview(missing())).toEqual([]);
    expect(toReview(without('listening', 'dictation', 'speaking'))).toEqual([]);
    const session = take(missing(4));
    const log = session.log.map((entry) =>
      entry.outcome === 'wrong' ? { ...entry, outcome: 'almost' as const } : entry,
    );
    expect(result({ ...session, log }).unitsToReview).toEqual([]);
  });

  it('num exercício de pares, só conta a palavra do par trocado', () => {
    let session = take(missing(), 4);
    const current = currentStep(session, plan);
    if (current?.type !== 'exercise' || current.exercise.type !== 'matchPairs') throw new Error();
    const { pairs } = current.exercise;
    const matches = pairs.map(({ target, source }, i) => ({
      target,
      source: i > 0 ? source : '-',
    }));
    session = answerStep(session, plan, { type: 'matchPairs', matches }, T0).session;
    expect(result(session).unitsToReview).toEqual([
      { unit: 't-u01', items: [units[0]?.vocab[0]?.id] },
    ]);
  });
});
