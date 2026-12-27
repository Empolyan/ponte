import { describe, expect, it } from 'vitest';
import { gradeExercise, recapExercise } from '../answers/gradeExercise.ts';
import {
  DAILY_REVIEW_ID,
  emptyProgress,
  itemHistory,
  readProgress,
  recordSession,
  type Progress,
} from '../progress/progress.ts';
import { lessonStates, unitSequence } from '../progress/path.ts';
import { planSession } from '../session/plan.ts';
import {
  answerStep,
  continueSession,
  resumeSession,
  startSession,
  summarizeSession,
} from '../session/session.ts';
import { makeUnit, respond, runSession } from '../testing/course.ts';
import { languages } from '../testing/fixtures.ts';
import { buildAgenda, dueItems } from './agenda.ts';
import {
  planDailyReview,
  restoreDailyReview,
  reviewLimit,
  type ReviewOptions,
} from './dailyReview.ts';
import { recallExercise, recallExerciseId } from './recallExercise.ts';

const timeZone = 'Europe/Lisbon';
const DAY = 86_400_000;
const T0 = Date.UTC(2026, 0, 5, 20);
const u1 = makeUnit(1);
const u2 = makeUnit(2);
const units = [u1, u2];

const lessonPlan = (id: string) => {
  const unit = units.find((candidate) => id.startsWith(`${candidate.id}.`));
  const plan = unit && planSession(unit, id, languages);
  if (!plan) throw new Error(id);
  return plan;
};
const doLesson = (progress: Progress, id: string, now: number) =>
  recordSession(progress, runSession(lessonPlan(id), now), lessonPlan(id), timeZone);
const doLessons = (ids: string[], now = T0) =>
  ids.reduce((progress, id, i) => doLesson(progress, id, now + i * 1_200_000), emptyProgress('c'));

const review = (progress: Progress, now: number, options: Partial<ReviewOptions> = {}) =>
  planDailyReview({
    units,
    progress,
    agenda: buildAgenda(progress, { now, timeZone }),
    languages,
    ...options,
  });
const typesOf = (plan: ReturnType<typeof review>['plan']) =>
  [...(plan?.exercises.values() ?? [])].map(({ type }) => type);
const all4 = ['t-u01.l1', 't-u01.l2', 't-u01.l3', 't-u01.l4'];

describe('escolher os exercícios', () => {
  const progress = doLessons(all4);
  const now = T0 + 3 * DAY;

  it('treina tudo o que está em dia, em poucos exercícios', () => {
    const { plan, due, covered, waiting } = review(progress, now, { limit: 30 });
    expect(due).toBe(28); // 24 palavras e 4 notas
    expect(covered).toBe(due);
    expect(waiting).toEqual([]);
    const trained = new Set(
      [...(plan?.exercises.values() ?? [])].flatMap(({ trains }) => [
        ...trains.vocab,
        ...trains.grammar,
      ]),
    );
    expect(trained.size).toBe(28);
    expect(plan?.steps.length).toBeLessThanOrEqual(14);
    expect(plan).toMatchObject({ id: DAILY_REVIEW_ID, kind: 'review', passingScore: null });
  });

  it('é determinista', () => {
    expect(review(progress, now)).toEqual(review(structuredClone(progress), now));
  });

  it('só usa lições começadas, até onde se chegou, e nunca os exercícios do teste', () => {
    const p = lessonPlan('t-u01.l1');
    let session = startSession(p, { now: T0, seed: 1 });
    for (let i = 0; i < 4; i++) {
      const step = p.steps[i];
      const exercise = step?.type === 'exercise' && p.exercises.get(step.exercise);
      if (exercise) session = answerStep(session, p, respond(exercise, true), T0).session;
      session = continueSession(session, p, T0);
    }
    const half = recordSession(emptyProgress('c'), session, p, timeZone);
    const { plan } = review(half, now);
    const known = ['t-u01.ex.0-pairs', 't-u01.ex.0-t0'];
    expect(plan?.steps.every(({ id }) => known.includes(id) || id.endsWith('.auto-recall'))).toBe(
      true,
    );
    for (let day = 1; day < 30; day++) {
      const steps =
        review(progress, T0 + day * DAY, { limit: 30, isExtra: true }).plan?.steps ?? [];
      const inTest = steps.filter(({ id }) => u1.test.exercises.includes(id));
      expect(inTest).toEqual([]);
    }
  });

  it('escrever um texto não mede a memória: fica fora da revisão', () => {
    const from = {
      ...u1,
      exercises: u1.exercises.map((exercise) =>
        exercise.id === 't-u01.ex.0-t0'
          ? {
              id: exercise.id,
              trains: exercise.trains,
              explanation: exercise.explanation,
              type: 'freeWriting' as const,
              prompt: 'Escreve.',
              minWords: 1,
              maxWords: 9,
              modelAnswer: { target: 'Bună!', source: 'Olá!' },
              checklist: ['Um', 'Dois'],
            }
          : exercise,
      ),
    };
    for (let day = 1; day < 20; day++) {
      const { plan } = review(progress, T0 + day * DAY, {
        units: [from],
        limit: 30,
        isExtra: true,
      });
      expect(plan && typesOf(plan)).not.toContain('freeWriting');
    }
  });

  it('não repete frases na mesma sessão e varia os tipos', () => {
    const { plan } = review(progress, now, { limit: 30 });
    const phrases = [...(plan?.exercises.values() ?? [])].map((exercise) =>
      recapExercise(exercise)
        .find(({ side }) => side === 'target')
        ?.text.replace(/[.,!?]/g, ''),
    );
    expect(new Set(phrases).size).toBe(phrases.length);
    const types = typesOf(plan);
    expect(new Set(types).size).toBeGreaterThan(1);
  });

  it('com limite, começa pelo que está mais em risco e diz o que fica para depois', () => {
    // A lição 1 foi há um mês e a 2 há três dias.
    const mixed = doLesson(doLesson(emptyProgress('c'), 't-u01.l1', T0 - 30 * DAY), 't-u01.l2', T0);
    const { plan, due, covered } = review(mixed, now, { limit: 2 });
    expect(plan?.steps).toHaveLength(2);
    expect(plan?.steps.every(({ id }) => id.startsWith('t-u01.ex.0-'))).toBe(true);
    expect(covered).toBeLessThan(due);
  });

  it('evita o que apareceu há pouco, se houver outro', () => {
    const first = review(progress, now, { limit: 30 });
    if (!first.plan) throw new Error('sem plano');
    const wrong = runSession(first.plan, now, () => false);
    const after = recordSession(progress, wrong, first.plan, timeZone);
    const second = review(after, now + DAY, { limit: 30 });
    const before = new Set(first.plan.steps.map(({ id }) => id));
    // Cada nota só tem um exercício: esses não têm alternativa.
    const free = [...(second.plan?.exercises.values() ?? [])].filter(
      ({ trains }) => trains.grammar.length === 0,
    );
    expect(free.length).toBeGreaterThan(5);
    expect(free.filter(({ id }) => before.has(id))).toEqual([]);
  });

  it('na primeira revisão volta a frase da lição; depois, só ao fim de uma semana', () => {
    const phrase = u1.exercises.find(
      ({ id, type, trains }) =>
        type === 'translation' && trains.grammar.length === 0 && !u1.test.exercises.includes(id),
    );
    if (!phrase) throw new Error('sem frase');
    // As palavras desta frase não têm mais nenhuma.
    const single = { ...u1, exercises: [phrase] };
    const planAt = (progress: Progress, day: number) => {
      const { plan } = review(progress, T0 + day * DAY, { units: [single], isExtra: true });
      if (!plan) throw new Error('sem plano');
      return plan;
    };
    const lesson = doLesson(emptyProgress('c'), 't-u01.l1', T0);
    const first = planAt(lesson, 1);
    expect([...first.exercises.keys()]).toContain(phrase.id);

    const session = runSession(first, T0 + DAY, () => false);
    const after = recordSession(lesson, session, first, timeZone);
    const second = [...planAt(after, 2).exercises.keys()];
    expect(second).not.toContain(phrase.id);
    expect(second).toEqual(expect.arrayContaining(phrase.trains.vocab.map(recallExerciseId)));
    expect([...planAt(after, 9).exercises.keys()]).toContain(phrase.id);
  });

  it('tem no máximo dois exercícios de associar pares', () => {
    const onlyPairs = {
      ...u1,
      exercises: u1.exercises.filter(
        ({ type, trains }) => type === 'matchPairs' || trains.grammar.length > 0,
      ),
    };
    const later = T0 + 10 * DAY;
    const { plan, covered, due } = review(progress, later, { units: [onlyPairs], limit: 30 });
    expect(typesOf(plan).filter((type) => type === 'matchPairs')).toHaveLength(2);
    // As outras palavras treinam-se na mesma, com o exercício gerado.
    expect(covered).toBe(due);
  });

  it('sem nada em dia não há plano; «rever mais» adianta sem estragar a agenda', () => {
    expect(review(emptyProgress('c'), now, { isExtra: true }).plan).toBeNull();
    const soon = T0 + 3_600_000 * 2;
    expect(review(progress, soon)).toEqual({ plan: null, due: 0, covered: 0, waiting: [] });
    const extra = review(progress, soon, { isExtra: true });
    expect(extra).toMatchObject({ due: 0, covered: 0 });
    expect(extra.plan?.steps.length).toBeGreaterThan(5);
    if (!extra.plan) return;

    for (const at of [soon, T0 + DAY]) {
      const before = buildAgenda(progress, { now: at, timeZone });
      const done = recordSession(progress, runSession(extra.plan, at), extra.plan, timeZone);
      const after = buildAgenda(done, { now: at, timeZone });
      for (const [id, { dueDay }] of before.items) {
        expect((after.items.get(id)?.dueDay ?? '') >= dueDay).toBe(true);
      }
    }

    // Repetir «rever mais» vai passando pelo resto, sem voltar aos mesmos exercícios.
    const seen = new Set<string>();
    let current = progress;
    for (let i = 0; i < 3; i++) {
      const at = soon + i * 600_000;
      const { plan } = review(current, at, { isExtra: true, limit: 3 });
      if (!plan) throw new Error('sem plano');
      for (const { id } of plan.steps) seen.add(id);
      current = recordSession(current, runSession(plan, at), plan, timeZone);
    }
    expect(seen.size).toBe(9);
  });

  it('o limite segue o objetivo diário', () => {
    expect([1, 5, 10, 15, 20, 60].map(reviewLimit)).toEqual([6, 10, 15, 20, 25, 30]);
  });
});

describe('escrever de memória', () => {
  /** Uma unidade em que as palavras só se reconhecem. */
  const recognised = {
    ...u1,
    exercises: u1.exercises.map((exercise) =>
      exercise.type === 'translation'
        ? { ...exercise, direction: 'targetToSource' as const }
        : exercise,
    ),
  };
  const wordId = 't-u01.v.w0-0';
  /** O exercício que a revisão escolhe para a palavra, depois de `days` dias de treino. */
  const exerciseAfter = (days: number, from = u1) => {
    const at = (day: number) => Math.floor((T0 + day * DAY) / 1000);
    const progress: Progress = {
      ...doLessons(['t-u01.l1']),
      answers: { [wordId]: Array.from({ length: days }, (_, day) => [at(day), 3]) },
      practiced: {},
    };
    const { plan } = review(progress, T0 + 400 * DAY, { units: [from] });
    const [exercise] = [...(plan?.exercises.values() ?? [])];
    return exercise;
  };
  const isWritten = (days: number, from = u1) => {
    const exercise = exerciseAfter(days, from);
    if (!exercise) throw new Error('sem exercício');
    return exercise.type === 'translation'
      ? exercise.direction === 'sourceToTarget'
      : exercise.type === 'fillBlanks';
  };

  it('uma vez sim, outra não, pede para escrever a palavra', () => {
    expect([2, 4, 6].map((days) => isWritten(days))).toEqual([true, true, true]);
    expect(exerciseAfter(2)).toMatchObject({ type: 'translation', direction: 'sourceToTarget' });
  });

  it('se o curso só a deixa reconhecer, gera o exercício', () => {
    expect(exerciseAfter(1, recognised)?.id).not.toBe(recallExerciseId(wordId));
    expect(exerciseAfter(2, recognised)?.id).toBe(recallExerciseId(wordId));
    expect(exerciseAfter(3, recognised)?.id).not.toBe(recallExerciseId(wordId));
    expect(exerciseAfter(4, recognised)?.id).toBe(recallExerciseId(wordId));
  });

  it('escrever uma forma que outra unidade juntou à palavra também é lembrar-se dela', () => {
    const [first] = recognised.lessons;
    if (!first) throw new Error('sem lições');
    const fill = {
      id: 't-u01.ex.new-form',
      type: 'fillBlanks' as const,
      trains: { vocab: [wordId], grammar: [] },
      explanation: 'Assim.',
      template: '{1}!',
      translation: 'Feito!',
      blanks: [{ answers: ['formanouă'] }],
    };
    const newForm = {
      id: 't-u01.f.w',
      item: wordId,
      forms: { participle: 'formanouă' },
      examples: [],
    };
    const from = {
      ...recognised,
      exercises: [...recognised.exercises, fill],
      newForms: [newForm],
      lessons: recognised.lessons.map((lesson) =>
        lesson === first
          ? {
              ...lesson,
              steps: [...lesson.steps, { id: 's.f', type: 'exercise' as const, exercise: fill.id }],
            }
          : lesson,
      ),
    };
    expect(exerciseAfter(2, from)?.id).toBe(fill.id);
  });
});

describe('sem exercício adequado', () => {
  const progress = doLessons(['t-u01.l1']);
  const now = T0 + 3 * DAY;
  /** Só restam os de ouvir. */
  const onlySound = {
    ...u1,
    exercises: u1.exercises.filter(({ type }) => type === 'dictation'),
  };

  it('sem voz, faz exercícios a partir das palavras; as notas ficam à espera', () => {
    const { plan, due, covered, waiting } = review(progress, now, {
      units: [onlySound],
      isAvailable: (type) => type !== 'dictation' && type !== 'listening',
    });
    expect(new Set(typesOf(plan))).toEqual(new Set(['fillBlanks']));
    expect([due, covered]).toEqual([6, 6]);
    expect(waiting).toEqual(['t-u01.g.n0']);
    if (!plan) return;
    const after = recordSession(progress, runSession(plan, now), plan, timeZone);
    expect(itemHistory(after, 't-u01.v.w0-0').at(-1)?.result).toBe('correct');
    expect(dueItems(buildAgenda(after, { now, timeZone })).map(({ id }) => id)).toEqual(waiting);
  });

  it('o que saiu do conteúdo é ignorado', () => {
    expect(review(progress, now, { units: [u2] })).toEqual({
      plan: null,
      due: 0,
      covered: 0,
      waiting: [],
    });
  });

  it('o exercício gerado aceita a palavra e a pista afasta os sinónimos', () => {
    const [item] = u1.vocab;
    if (!item) throw new Error('sem palavras');
    const exercise = recallExercise({
      ...item,
      target: 'cu plăcere',
      translations: ['de nada', 'com prazer'],
    });
    expect(exercise).toMatchObject({
      id: recallExerciseId(item.id),
      type: 'fillBlanks',
      translation: 'de nada / com prazer',
      blanks: [{ answers: ['cu plăcere'], hint: 'c… p… (2, 7)' }],
      explanation: '[[cu plăcere]]: de nada / com prazer',
    });
    const grade = (text: string) =>
      gradeExercise(exercise, { type: 'fillBlanks', texts: [text] }, languages).result;
    expect(['Cu plăcere!', 'cu placere', 'cu drag'].map(grade)).toEqual([
      'correct',
      'almost',
      'wrong',
    ]);
  });
});

describe('fazer e guardar a revisão', () => {
  const progress = doLessons(all4);
  const now = T0 + 3 * DAY;
  const { plan } = review(progress, now);
  if (!plan) throw new Error('sem plano');

  it('os erros voltam no fim, como nas lições', () => {
    const session = runSession(plan, now, (exercise) => exercise.id !== plan.steps[0]?.id);
    expect(session.queue).toHaveLength(plan.steps.length + 1);
    expect(session.queue.at(-1)).toBe(plan.steps[0]?.id);
    expect(summarizeSession(session, plan)).toMatchObject({
      wrong: 1,
      isPassed: null,
      toReview: [{ isRecovered: true }],
    });
  });

  it('conta tempo, exercícios e respostas, num só registo que não cresce', () => {
    const states = lessonStates(units.flatMap(unitSequence), progress);
    let after = progress;
    for (let day = 0; day < 60; day++) {
      const at = now + day * DAY;
      const next = review(after, at, { isExtra: true, limit: 5 }).plan;
      if (!next) throw new Error('sem plano');
      after = recordSession(after, runSession(next, at), next, timeZone);
    }
    expect(Object.keys(after.lessons)).toEqual([...Object.keys(progress.lessons), DAILY_REVIEW_ID]);
    expect(after.lessons[DAILY_REVIEW_ID]).toMatchObject({ runs: 60 });
    expect(Object.keys(after.seconds)).toHaveLength(61);
    expect(after.exercises.total).toBeGreaterThan(progress.exercises.total);
    expect(lessonStates(units.flatMap(unitSequence), after)).toEqual(states);
    expect(readProgress(JSON.parse(JSON.stringify(after))).status).toBe('ok');
  });

  it('a revisão do dia fica feita, mesmo que se comece outra a seguir', () => {
    expect(progress.reviewedOn).toBeNull();
    const done = recordSession(progress, runSession(plan, now), plan, timeZone);
    expect(done.reviewedOn).toBe('2026-01-08');

    const extra = review(done, now + 600_000, { isExtra: true }).plan;
    if (!extra) throw new Error('sem plano');
    const started = startSession(extra, { now: now + 600_000, seed: 1 });
    expect(recordSession(done, started, extra, timeZone).reviewedOn).toBe('2026-01-08');
    // Começar não chega, e uma lição não é uma revisão.
    expect(recordSession(progress, started, extra, timeZone).reviewedOn).toBeNull();
    expect(doLesson(progress, 't-u02.l1', now).reviewedOn).toBeNull();
  });

  it('retoma a meio, mesmo com o progresso já gravado', () => {
    let session = startSession(plan, { now, seed: 3 });
    const [step] = plan.steps;
    const exercise = plan.exercises.get(step?.id ?? '');
    if (!exercise) throw new Error('sem exercício');
    session = answerStep(session, plan, respond(exercise, false), now + 20_000).session;
    session = continueSession(session, plan, now + 20_000);
    const saved: unknown = JSON.parse(JSON.stringify(session));
    const later = { units, languages, now: now + 600_000, timeZone };

    const restored = restoreDailyReview(saved, later);
    expect(restored?.fingerprint).toBe(plan.fingerprint);
    if (!restored) return;
    const resumed = resumeSession(saved, restored, { now: later.now, seed: 9 });
    expect(resumed).toMatchObject({ isResumed: true, session: { position: 1, seed: 3 } });

    expect(restoreDailyReview(saved, { ...later, now: now + DAY })).toBeNull();
    expect(restoreDailyReview(saved, { ...later, units: [u2] })).toBeNull();
    const finished = runSession(plan, now);
    const lesson = startSession(lessonPlan('t-u01.l1'), { now, seed: 1 });
    for (const bad of [undefined, null, 'x', {}, finished, lesson]) {
      expect(restoreDailyReview(bad, later)).toBeNull();
    }
  });

  it('retoma também os exercícios gerados', () => {
    const generated = review(doLessons(['t-u01.l1']), now, { isAvailable: () => false }).plan;
    if (!generated) throw new Error('sem plano');
    const saved = startSession(generated, { now, seed: 1 });
    expect(restoreDailyReview(saved, { units, languages, now, timeZone })).toEqual(generated);
  });
});
