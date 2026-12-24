import type { ExerciseResponse, SupportedExercise } from '../answers/gradeExercise.ts';
import type { Progress } from '../progress/progress.ts';
import { unitSchema, type Unit } from '../schemas/content.ts';
import type { SessionPlan } from '../session/plan.ts';
import {
  answerStep,
  continueSession,
  currentStep,
  isFinished,
  startSession,
  type Session,
} from '../session/session.ts';
import { unit as base } from './fixtures.ts';

/** Curso inventado, só para testes: cada unidade tem 4 lições com 6 palavras e uma nota. */
export const WORDS_PER_LESSON = 6;

const letters = (n: number) => {
  let text = '';
  for (let rest = n + 700; rest > 0; rest = Math.floor(rest / 26)) {
    text += String.fromCharCode(97 + (rest % 26));
  }
  return text;
};

export function makeUnit(number: number): Unit {
  const u = `t-u${String(number).padStart(2, '0')}`;
  const lessons = [0, 1, 2, 3].map((l) => {
    const words = Array.from({ length: WORDS_PER_LESSON }, (_, i) => {
      const n = number * 100 + l * WORDS_PER_LESSON + i;
      return { id: `${u}.v.w${l}-${i}`, target: `ro${letters(n)}`, source: `pt${letters(n)}` };
    });
    const note = `${u}.g.n${l}`;
    const common = { explanation: 'Assim.' };
    const sentence = (list: typeof words, side: 'target' | 'source') =>
      list.map((word) => word[side]).join(' ');
    const exercises = [
      {
        ...common,
        id: `${u}.ex.${l}-pairs`,
        type: 'matchPairs',
        trains: { vocab: words.slice(0, 4).map(({ id }) => id), grammar: [] },
        pairs: words.slice(0, 4).map(({ target, source }) => ({ target, source })),
      },
      ...words.map((word, i) => {
        const pair = [word, words[(i + 1) % words.length] ?? word];
        return {
          ...common,
          id: `${u}.ex.${l}-t${i}`,
          type: 'translation',
          direction: i % 2 === 0 ? 'targetToSource' : 'sourceToTarget',
          trains: { vocab: pair.map(({ id }) => id), grammar: i === 0 ? [note] : [] },
          prompt: sentence(pair, i % 2 === 0 ? 'target' : 'source'),
          answers: [sentence(pair, i % 2 === 0 ? 'source' : 'target')],
        };
      }),
      ...words.slice(0, 5).map((word, i) => ({
        ...common,
        id: `${u}.ex.${l}-d${i}`,
        type: 'dictation',
        trains: { vocab: [word.id], grammar: [] },
        phrase: { target: `${word.target}!`, source: `${word.source}!` },
        alternatives: [],
      })),
    ];
    return { words, note, exercises };
  });
  const lesson = (id: string, exercises: string[], words: string[] = []) => ({
    id: `${u}.${id}`,
    title: id,
    goal: id,
    minutes: 5,
    steps: [
      ...(words.length > 0
        ? [
            { id: `${u}.${id}.s.a`, type: 'vocab', items: words.slice(0, 3) },
            { id: `${u}.${id}.s.b`, type: 'vocab', items: words.slice(3) },
          ]
        : []),
      ...exercises.map((exercise) => ({
        id: `${u}.${id}.s.${exercise.split('.').at(-1) ?? ''}`,
        type: 'exercise',
        exercise,
      })),
    ],
  });
  const [note] = base.grammar;
  const [word] = base.vocab;
  const all = lessons.flatMap(({ exercises }) => exercises.map(({ id }) => id));
  const isTest = (id: string) => id.endsWith('-d4');
  return unitSchema.parse({
    ...base,
    id: u,
    vocab: lessons.flatMap(({ words }) =>
      words.map(({ id, target, source }) => ({ ...word, id, target, translations: [source] })),
    ),
    grammar: lessons.map((entry) => ({ ...note, id: entry.note })),
    exercises: lessons.flatMap(({ exercises }) => exercises),
    lessons: lessons.map(({ words, exercises }, l) =>
      lesson(
        `l${l + 1}`,
        exercises.map(({ id }) => id).filter((id) => !isTest(id)),
        words.map(({ id }) => id),
      ),
    ),
    review: lesson(
      'rev',
      all.filter((id) => id.endsWith('-pairs')),
    ),
    test: { id: `${u}.test`, passingScore: 0.7, exercises: [...all.filter(isTest), all[0]] },
  });
}

/** Resposta certa, ou errada, a um exercício. */
export function respond(exercise: SupportedExercise, isRight: boolean): ExerciseResponse {
  const no = 'zzz';
  switch (exercise.type) {
    case 'matchPairs':
      return {
        type: exercise.type,
        matches: exercise.pairs.map(({ target, source }) => ({
          target,
          source: isRight ? source : no,
        })),
      };
    case 'translation':
      return { type: exercise.type, text: isRight ? (exercise.answers[0] ?? '') : no };
    case 'dictation':
      return { type: exercise.type, text: isRight ? exercise.phrase.target : no };
    case 'fillBlanks':
      return {
        type: exercise.type,
        texts: exercise.blanks.map(({ answers }) => (isRight ? (answers[0] ?? '') : no)),
      };
    case 'multipleChoice':
    case 'chooseForm':
      return {
        type: exercise.type,
        option: exercise.options.find(({ correct }) => correct === isRight)?.id ?? '',
      };
    default:
      throw new Error(`por fazer: ${exercise.type}`);
  }
}

/** Faz uma sessão até ao fim, com 20 segundos por passo. */
export function runSession(
  plan: SessionPlan,
  start: number,
  isRight: (exercise: SupportedExercise, now: number) => boolean = () => true,
): Session {
  let session = startSession(plan, { now: start, seed: 1 });
  let now = start;
  while (!isFinished(session)) {
    now += 20_000;
    const current = currentStep(session, plan);
    if (current?.type === 'exercise') {
      const right = current.attempt > 1 || isRight(current.exercise, now);
      session = answerStep(session, plan, respond(current.exercise, right), now).session;
    }
    session = continueSession(session, plan, now);
  }
  return session;
}

/** O mesmo progresso, como a versão 1 o guardava. */
export const asVersion1 = ({ courseId, lessons, exercises, seconds, answers }: Progress) => ({
  version: 1,
  courseId,
  lessons,
  exercises,
  seconds,
  answers,
});
