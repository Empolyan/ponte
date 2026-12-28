import { z } from 'zod';
import {
  gradeExercise,
  joinPieces,
  type ExerciseGrade,
  type ExerciseResponse,
} from '../answers/gradeExercise.ts';
import type { Exercise, ExerciseType } from '../schemas/exercise.ts';
import type { AnswerResult } from '../answers/gradeWritten.ts';
import { idSchema } from '../schemas/common.ts';
import type { Step } from '../schemas/content.ts';
import type { SessionPlan } from './plan.ts';
import { shuffle } from './random.ts';

export const answerResultSchema = z.enum(['correct', 'almost', 'wrong']);

const logEntrySchema = z.strictObject({
  step: idSchema,
  /** Instante em que o passo acabou, em milissegundos. */
  at: z.int().nonnegative(),
  /** Tempo de estudo neste passo. */
  seconds: z.int().nonnegative(),
  outcome: z.enum(['seen', 'skipped', ...answerResultSchema.options]),
  /** Resultado de cada campo do exercício. Vazio nos outros passos. */
  fields: z.array(answerResultSchema),
});

/** Sessão a meio, pronta a guardar em JSON. Só se altera com as funções deste ficheiro. */
export const sessionSchema = z
  .strictObject({
    version: z.literal(1),
    plan: idSchema,
    fingerprint: z.string(),
    seed: z.int(),
    startedAt: z.int().nonnegative(),
    /** Último instante contado como estudo. */
    clock: z.int().nonnegative(),
    /** Ids dos passos, com as repetições no fim. */
    queue: z.array(idSchema),
    position: z.int().nonnegative(),
    /** Um registo por passo feito; o do passo atual só existe depois da resposta. */
    log: z.array(logEntrySchema),
  })
  .refine(
    ({ queue, position, log }) =>
      position <= queue.length &&
      log.length <= queue.length &&
      (log.length === position || log.length === position + 1) &&
      log.every(({ step }, i) => step === queue[i]),
    'a sessão guardada não é coerente',
  );
export type Session = z.infer<typeof sessionSchema>;

/** Vezes que um exercício pode aparecer: a primeira e as repetições depois de errar. */
export const MAX_ATTEMPTS = 3;
/** Tempo máximo contado num passo: acima disto, a pessoa parou. */
export const MAX_STEP_SECONDS = 180;

/** Escrever um texto demora: até aqui, ainda é estudo. */
export const MAX_WRITING_SECONDS = 900;

/** «Agora não posso»: exigem som ou voz. */
const SKIPPABLE: readonly ExerciseType[] = ['dictation', 'listening', 'speaking'];

interface StartOptions {
  /** Instante atual, em milissegundos. */
  now: number;
  /** Número inteiro qualquer, que decide a ordem das alternativas. */
  seed: number;
}

export const startSession = (plan: SessionPlan, { now, seed }: StartOptions): Session => ({
  version: 1,
  plan: plan.id,
  fingerprint: plan.fingerprint,
  seed,
  startedAt: now,
  clock: now,
  queue: plan.steps.map(({ id }) => id),
  position: 0,
  log: [],
});

/**
 * Retoma uma sessão guardada. Começa uma nova se não houver nenhuma, se já tinha acabado, se estiver
 * estragada ou se o conteúdo mudou entretanto.
 */
export function resumeSession(
  saved: unknown,
  plan: SessionPlan,
  options: StartOptions,
): { session: Session; isResumed: boolean } {
  const data = readSession(saved, plan);
  if (!data || isFinished(data)) {
    return { session: startSession(plan, options), isResumed: false };
  }
  // Se já tinha respondido, viu a correção: segue para o passo seguinte.
  const position = data.log.length;
  return { session: { ...data, position, clock: options.now }, isResumed: true };
}

/** Uma sessão guardada que já acabou, para voltar a ver o resultado. `null` se o conteúdo mudou. */
export function finishedSession(saved: unknown, plan: SessionPlan): Session | null {
  const data = readSession(saved, plan);
  return data && isFinished(data) ? data : null;
}

/** `null` se estiver estragada, for de outro plano ou se o conteúdo tiver mudado. */
function readSession(saved: unknown, plan: SessionPlan): Session | null {
  const { data } = sessionSchema.safeParse(saved);
  if (!data || data.plan !== plan.id || data.fingerprint !== plan.fingerprint) return null;
  return data.queue.every((id) => plan.steps.some((step) => step.id === id)) ? data : null;
}

export const isFinished = ({ position, queue }: Session) => position >= queue.length;
const isAnswered = ({ position, log }: Session) => log.length > position;

export type SessionStep =
  | { type: 'content'; step: Exclude<Step, { type: 'exercise' }> }
  | {
      type: 'exercise';
      step: Extract<Step, { type: 'exercise' }>;
      /** Já com as alternativas e as peças baralhadas. */
      exercise: Exercise;
      /** As duas colunas de `matchPairs`, baralhadas. `null` nos outros tipos. */
      columns: { targets: string[]; sources: string[] } | null;
      /** 1 na primeira vez; mais nas repetições. */
      attempt: number;
      isAnswered: boolean;
      /** Pode usar `skipStep`: exercício de ouvir ou de falar. */
      canSkip: boolean;
    };

/** Passo a mostrar, ou `null` se a sessão acabou. */
export function currentStep(session: Session, plan: SessionPlan): SessionStep | null {
  const id = session.queue[session.position];
  const step = plan.steps.find((candidate) => candidate.id === id);
  if (!step) return null;
  if (step.type !== 'exercise') return { type: 'content', step };
  const exercise = plan.exercises.get(step.exercise);
  if (!exercise) return null;
  const attempt = session.queue.slice(0, session.position + 1).filter((q) => q === id).length;
  return {
    type: 'exercise',
    step,
    ...arrange(exercise, `${session.seed}:${step.id}:${attempt}`),
    attempt,
    isAnswered: isAnswered(session),
    canSkip: SKIPPABLE.includes(exercise.type),
  };
}

/**
 * Avalia a resposta ao exercício atual e devolve a sessão já com o registo. Depois de mostrar a
 * correção, chama `continueSession`. Só a primeira resposta conta.
 */
export function answerStep(
  session: Session,
  plan: SessionPlan,
  response: ExerciseResponse,
  now: number,
): { session: Session; grade: ExerciseGrade } {
  const current = currentStep(session, plan);
  if (current?.type !== 'exercise') throw new Error('o passo atual não é um exercício');
  const grade = gradeExercise(current.exercise, response, plan.languages);
  if (current.isAnswered) return { session, grade };

  // Um texto escrito não tem correção. O reconhecimento de voz falha muito, sobretudo com nomes: não
  // perceber não conta como erro.
  const { type } = current.exercise;
  const isUngraded = type === 'freeWriting' || (type === 'speaking' && grade.result === 'wrong');
  const outcome = isUngraded ? 'seen' : grade.result;
  const logged = log(session, current.step.id, outcome, now, {
    grade,
    ...(type === 'freeWriting' && { maxSeconds: MAX_WRITING_SECONDS }),
  });
  const isRepeated = outcome === 'wrong' && plan.kind !== 'test' && current.attempt < MAX_ATTEMPTS;
  return {
    session: isRepeated ? { ...logged, queue: [...logged.queue, current.step.id] } : logged,
    grade,
  };
}

/** Passa ao passo seguinte. Num exercício sem resposta, não faz nada. */
export function continueSession(session: Session, plan: SessionPlan, now: number): Session {
  const current = currentStep(session, plan);
  if (!current) return session;
  if (current.type === 'exercise') {
    return current.isAnswered ? { ...session, position: session.position + 1 } : session;
  }
  return { ...log(session, current.step.id, 'seen', now), position: session.position + 1 };
}

/** «Agora não posso»: passa à frente sem contar como erro nem como treino. */
export function skipStep(session: Session, plan: SessionPlan, now: number): Session {
  const current = currentStep(session, plan);
  if (current?.type !== 'exercise' || !current.canSkip || current.isAnswered) return session;
  return { ...log(session, current.step.id, 'skipped', now), position: session.position + 1 };
}

/** Passos feitos e por fazer. O total cresce com as repetições, mas a fração nunca desce. */
export const sessionProgress = ({ queue, log: { length } }: Session) => ({
  done: length,
  total: queue.length,
});

export interface OutcomeCounts {
  /** Exercícios respondidos, sem os saltados. */
  total: number;
  /** Certos, quase certos e errados à primeira. */
  correct: number;
  almost: number;
  wrong: number;
  /** Saltados sem nunca terem sido respondidos. */
  skipped: number;
  /** De 0 a 1, à primeira. «Quase» conta como acerto. `null` se nada foi respondido. */
  score: number | null;
}

export interface SessionSummary extends OutcomeCounts {
  /** Resultado do teste. `null` nas lições, nas revisões e a meio de um teste. */
  isPassed: boolean | null;
  toReview: {
    exercise: Exercise;
    result: Exclude<AnswerResult, 'correct'>;
    /** Resultado de cada campo à primeira, para `recapExercise`. */
    fields: AnswerResult[];
    /** Acertou depois, numa repetição. */
    isRecovered: boolean;
  }[];
  /** Tempo de estudo. */
  seconds: number;
}

/** Resumo de uma sessão. Num exame, o que não conta para a nota só entra no tempo de estudo. */
export function summarizeSession(session: Session, plan: SessionPlan): SessionSummary {
  const ungraded = new Set(
    plan.exam?.parts.flatMap(({ isGraded, steps }) => (isGraded ? [] : steps)),
  );
  const entries = firstAttempts(session).filter(({ step }) => !ungraded.has(step));
  const toReview: SessionSummary['toReview'] = [];
  for (const { step, outcome, fields } of entries) {
    if (outcome !== 'almost' && outcome !== 'wrong') continue;
    const found = plan.steps.find(({ id }) => id === step);
    const exercise = found?.type === 'exercise' && plan.exercises.get(found.exercise);
    if (!exercise) continue;
    const isRecovered =
      outcome === 'wrong' &&
      session.log.some((entry) => entry.step === step && isRight(entry.outcome));
    toReview.push({ exercise, result: outcome, fields, isRecovered });
  }
  const counts = countOutcomes(entries);
  return {
    ...counts,
    isPassed:
      plan.passingScore === null || !isFinished(session)
        ? null
        : counts.score !== null && counts.score >= plan.passingScore,
    toReview,
    seconds: session.log.reduce((sum, { seconds }) => sum + seconds, 0),
  };
}

/** Conta os resultados de uma lista de `firstAttempts`. */
export function countOutcomes(entries: readonly LogEntry[]): OutcomeCounts {
  const count = { seen: 0, skipped: 0, correct: 0, almost: 0, wrong: 0 };
  for (const { outcome } of entries) count[outcome]++;
  const { correct, almost, wrong, skipped } = count;
  const total = correct + almost + wrong;
  const score = total === 0 ? null : (correct + almost) / total;
  return { total, correct, almost, wrong, skipped, score };
}

type LogEntry = Session['log'][number];

const isRight = (outcome: LogEntry['outcome']) => outcome === 'correct' || outcome === 'almost';

/** Primeira passagem por cada passo: as repetições vêm logo a seguir ao erro e medem pouco. */
export const firstAttempts = ({ log: entries }: Session): LogEntry[] =>
  entries.filter(({ step }, i) => entries.findIndex((entry) => entry.step === step) === i);

function log(
  session: Session,
  step: string,
  outcome: LogEntry['outcome'],
  now: number,
  { grade, maxSeconds = MAX_STEP_SECONDS }: { grade?: ExerciseGrade; maxSeconds?: number } = {},
): Session {
  const elapsed = Math.round((now - session.clock) / 1000);
  const entry: LogEntry = {
    step,
    at: now,
    seconds: Math.min(Math.max(elapsed, 0), maxSeconds),
    outcome,
    fields: grade?.fields.map(({ result }) => result) ?? [],
  };
  return { ...session, clock: now, log: [...session.log, entry] };
}

/** Baralha o que a pessoa vai escolher, sem deixar a resposta à vista. */
function arrange(
  exercise: Exercise,
  seed: string,
): { exercise: Exercise; columns: { targets: string[]; sources: string[] } | null } {
  switch (exercise.type) {
    case 'multipleChoice':
    case 'chooseForm':
      return { exercise: { ...exercise, options: shuffle(exercise.options, seed) }, columns: null };
    case 'listening':
    case 'reading': {
      const questions = exercise.questions.map((question) => ({
        ...question,
        options: shuffle(question.options, `${seed}:${question.id}`),
      }));
      return { exercise: { ...exercise, questions }, columns: null };
    }
    case 'wordBank': {
      const answers = exercise.answers.map(joinPieces);
      const bank = shuffle(exercise.bank, seed, (order) =>
        answers.some((answer) => joinPieces(order).startsWith(answer)),
      );
      return { exercise: { ...exercise, bank }, columns: null };
    }
    case 'matchPairs': {
      const pairs = shuffle(exercise.pairs, `${seed}:targets`);
      const sources = shuffle(
        pairs.map(({ source }) => source),
        `${seed}:sources`,
        (order) => order.every((source, i) => source === pairs[i]?.source),
      );
      return { exercise, columns: { targets: pairs.map(({ target }) => target), sources } };
    }
    default:
      return { exercise, columns: null };
  }
}
