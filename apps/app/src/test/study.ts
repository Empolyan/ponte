import {
  answerStep,
  buildAgenda,
  continueSession,
  currentStep,
  emptyProgress,
  isFinished,
  planDailyReview,
  planSession,
  recordSession,
  startSession,
  unitSequence,
  type CourseLanguages,
  type ExerciseResponse,
  type Progress,
  type Session,
  type SessionPlan,
  type Exercise,
  type Unit,
} from '@ponte/core';

export const DAY = 86_400_000;
export const timeZone = 'Europe/Lisbon';

/** Resposta certa, ou errada, a um exercício. */
export function respond(exercise: Exercise, isRight: boolean): ExerciseResponse {
  const no = 'zzz';
  const { type } = exercise;
  const choose = (options: readonly { id: string; correct: boolean }[]) =>
    options.find(({ correct }) => correct === isRight)?.id ?? '';
  const first = (fields: readonly { answers: readonly string[] }[]) =>
    fields.map(({ answers }) => (isRight ? (answers[0] ?? '') : no));
  switch (type) {
    case 'multipleChoice':
    case 'chooseForm':
      return { type, option: choose(exercise.options) };
    case 'listening':
    case 'reading':
      return {
        type,
        options: Object.fromEntries(
          exercise.questions.map(({ id, options }) => [id, choose(options)]),
        ),
      };
    case 'translation':
      return { type, text: isRight ? (exercise.answers[0] ?? '') : no };
    case 'freeWriting':
      return { type, text: isRight ? exercise.modelAnswer.target : no };
    case 'dictation':
      return { type, text: isRight ? exercise.phrase.target : no };
    case 'speaking':
      return { type, transcripts: [isRight ? exercise.phrase.target : no] };
    case 'wordBank':
      return { type, pieces: isRight ? (exercise.answers[0] ?? []) : [no] };
    case 'fillBlanks':
      return { type, texts: first(exercise.blanks) };
    case 'inflection':
      return { type, texts: first(exercise.cells) };
    case 'matchPairs':
      return {
        type,
        matches: exercise.pairs.map(({ target, source }) => ({
          target,
          source: isRight ? source : no,
        })),
      };
  }
}

interface RunOptions {
  /** Só conta na primeira vez de cada exercício: nas repetições acerta-se sempre. */
  isRight?: (exercise: Exercise) => boolean;
  /** Para depois deste número de passos. */
  until?: number;
}

/** Faz uma sessão com 25 segundos por passo. */
export function runSession(
  plan: SessionPlan,
  start: number,
  { isRight = () => true, until = Infinity }: RunOptions = {},
): Session {
  let session = startSession(plan, { now: start, seed: 1 });
  let now = start;
  while (!isFinished(session) && session.position < until) {
    now += 25_000;
    const current = currentStep(session, plan);
    if (current?.type === 'exercise') {
      const right = current.attempt > 1 || isRight(current.exercise);
      session = answerStep(session, plan, respond(current.exercise, right), now).session;
    }
    session = continueSession(session, plan, now);
  }
  return session;
}

export const planOf = (unit: Unit, id: string, languages: CourseLanguages): SessionPlan => {
  const plan = planSession(unit, id, languages);
  if (!plan) throw new Error(`Missing lesson: ${id}`);
  return plan;
};

interface StudyOptions {
  units: readonly Unit[];
  languages: CourseLanguages;
  /** Instante da primeira lição. */
  start: number;
  /** Ids do que se faz, pela ordem do curso. Por omissão, tudo. */
  lessons?: readonly string[];
  lessonsPerDay?: number;
  /** Dias de estudo, com lição ou só com revisão. */
  days: number;
  /** Faz também a revisão de cada dia, antes da lição. */
  isReviewing?: boolean;
  /** Falha um exercício em cada `mistakes`. */
  mistakes?: number;
  /** Lições e testes que correm mal. */
  failed?: readonly string[];
}

/** Dias de estudo seguidos: em cada um, a revisão e depois uma lição. Devolve o progresso no fim. */
export function study({
  units,
  languages,
  start,
  lessons = units.flatMap(unitSequence),
  lessonsPerDay = 1,
  days,
  isReviewing = true,
  mistakes = 8,
  failed = [],
}: StudyOptions): Progress {
  const pending = [...lessons];
  let progress = emptyProgress('ro-pt-pt');
  let answered = 0;
  const isRight = () => ++answered % mistakes !== 0;
  for (let day = 0; day < days; day++) {
    const now = start + day * DAY;
    if (isReviewing) {
      const agenda = buildAgenda(progress, { now, timeZone });
      const { plan } = planDailyReview({ units, progress, agenda, languages });
      if (plan) {
        progress = recordSession(progress, runSession(plan, now, { isRight }), plan, timeZone);
      }
    }
    for (const [i, id] of pending.splice(0, lessonsPerDay).entries()) {
      const unit = units.find((candidate) => id.startsWith(`${candidate.id}.`));
      if (!unit) throw new Error(`Missing unit: ${id}`);
      const lesson = planOf(unit, id, languages);
      const session = runSession(lesson, now + (i + 1) * 1_200_000, {
        isRight: failed.includes(id) ? () => false : isRight,
      });
      progress = recordSession(progress, session, lesson, timeZone);
    }
  }
  return progress;
}
