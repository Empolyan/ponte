import { z } from 'zod';
import type { AnswerResult } from '../answers/gradeWritten.ts';
import { idSchema } from '../schemas/common.ts';
import type { SessionPlan } from '../session/plan.ts';
import { firstAttempts, isFinished, summarizeSession, type Session } from '../session/session.ts';
import { dayOf } from './calendar.ts';

const PROGRESS_VERSION = 2;

const lessonProgressSchema = z.strictObject({
  /** Quando ficou feita pela primeira vez, em segundos. Um teste só fica feito quando passa. */
  doneAt: z.int().nonnegative().nullable(),
  /** Melhor nota, de 0 a 1. `null` se ainda não há nenhuma. */
  bestScore: z.number().min(0).max(1).nullable(),
  /** Vezes que chegou ao fim. */
  runs: z.int().nonnegative(),
  /** Até onde a última sessão já foi junta: permite juntá-la várias vezes sem repetir nada. */
  recorded: z.strictObject({
    startedAt: z.int().nonnegative(),
    entries: z.int().nonnegative(),
    isFinished: z.boolean(),
  }),
});
export type LessonProgress = z.infer<typeof lessonProgressSchema>;

/** O que uma sessão somou aos totais. É o que permite juntar dois progressos sem contar a dobrar. */
const sessionTotalsSchema = z.strictObject({
  seconds: z.record(z.iso.date(), z.int().nonnegative()),
  total: z.int().nonnegative(),
  right: z.int().nonnegative(),
});
export type SessionTotals = z.infer<typeof sessionTotalsSchema>;

/** Campos da versão 1, que se mantêm iguais na 2. */
const commonFields = {
  courseId: idSchema,
  /** Lições, revisões e testes, pelo id. A revisão diária tem um só registo, `DAILY_REVIEW_ID`. */
  lessons: z.record(idSchema, lessonProgressSchema),
  /** Exercícios respondidos e acertados à primeira, em todas as sessões. «Quase» conta como certo. */
  exercises: z.strictObject({ total: z.int().nonnegative(), right: z.int().nonnegative() }),
  /** Segundos de estudo por dia local. */
  seconds: z.record(z.iso.date(), z.int().nonnegative()),
  /** Respostas por item treinado, da mais antiga para a mais recente. 1 errado, 2 quase, 3 certo. */
  answers: z.record(
    idSchema,
    z.array(z.tuple([z.int().nonnegative(), z.union([z.literal(1), z.literal(2), z.literal(3)])])),
  ),
};

const progressV1Schema = z.strictObject({ version: z.literal(1), ...commonFields });

/**
 * Progresso num curso. O registo das respostas é o que cresce: `[segundos, resultado]` ocupa cerca
 * de 15 bytes. Lê-se com `itemHistory`, não diretamente.
 */
export const progressSchema = z.strictObject({
  version: z.literal(PROGRESS_VERSION),
  ...commonFields,
  /**
   * De onde vêm `seconds` e `exercises`, por instante em que cada sessão começou. O que vinha da
   * versão 1, que não o sabia, fica junto em `v1-<segundos da primeira resposta>`.
   */
  sessions: z.record(z.string().regex(/^(?:v1-)?\d+$/), sessionTotalsSchema),
  /** Última vez, em segundos, que cada exercício apareceu. Só os últimos `PRACTICED_DAYS` dias. */
  practiced: z.record(idSchema, z.int().nonnegative()),
  /** Último dia local em que se acabou uma revisão diária. Continua feita, mesmo que se comece outra. */
  reviewedOn: z.iso.date().nullable(),
});
export type Progress = z.infer<typeof progressSchema>;

/** Id da sessão e do registo da revisão diária. Os do conteúdo começam sempre pelo da unidade. */
export const DAILY_REVIEW_ID = 'daily-review';
/** Durante quantos dias se sabe que um exercício apareceu há pouco. */
export const PRACTICED_DAYS = 28;

const CODES = { wrong: 1, almost: 2, correct: 3 } as const;
const RESULTS = { 1: 'wrong', 2: 'almost', 3: 'correct' } as const;

export const emptyProgress = (courseId: string): Progress => ({
  version: PROGRESS_VERSION,
  courseId,
  lessons: {},
  exercises: { total: 0, right: 0 },
  seconds: {},
  answers: {},
  sessions: {},
  practiced: {},
  reviewedOn: null,
});

export type ReadProgress =
  | { status: 'ok'; progress: Progress }
  /** Ainda não há nada guardado. */
  | { status: 'empty' }
  /** Feito por uma versão mais recente da app: não gravar por cima. */
  | { status: 'newer' }
  /** Estragado: não gravar por cima sem avisar. */
  | { status: 'invalid' };

/** Lê o progresso guardado ou importado. É aqui que entram as migrações de versões antigas. */
export function readProgress(saved: unknown): ReadProgress {
  if (saved === undefined || saved === null) return { status: 'empty' };
  const { data } = progressSchema.safeParse(saved);
  if (data) return { status: 'ok', progress: data };
  const old = progressV1Schema.safeParse(saved);
  if (old.success) return { status: 'ok', progress: migrateV1(old.data) };
  const versioned = z.object({ version: z.int() }).safeParse(saved);
  const isNewer = versioned.success && versioned.data.version > PROGRESS_VERSION;
  return { status: isNewer ? 'newer' : 'invalid' };
}

/**
 * A versão 1 só tinha totais. Ficam todos numa sessão, com uma chave que não muda se a migração se
 * repetir e que é diferente em cada dispositivo: a primeira resposta, ou o início da primeira lição.
 */
function migrateV1(old: z.infer<typeof progressV1Schema>): Progress {
  const { seconds, exercises, answers, lessons } = old;
  let first = Infinity;
  for (const list of Object.values(answers)) for (const [at] of list) first = Math.min(first, at);
  if (first === Infinity) {
    for (const { recorded } of Object.values(lessons)) {
      first = Math.min(first, Math.floor(recorded.startedAt / 1000));
    }
  }
  const hasTotals = exercises.total > 0 || Object.keys(seconds).length > 0;
  return {
    ...old,
    version: PROGRESS_VERSION,
    sessions: hasTotals
      ? { [`v1-${first === Infinity ? 0 : first}`]: { seconds, ...exercises } }
      : {},
    practiced: {},
    reviewedOn: null,
  };
}

/** Só o que apareceu há pouco, a contar do exercício mais recente. */
export function recentlyPracticed(practiced: Progress['practiced']): Progress['practiced'] {
  const entries = Object.entries(practiced);
  const newest = entries.reduce((max, [, at]) => Math.max(max, at), 0);
  return Object.fromEntries(entries.filter(([, at]) => at >= newest - PRACTICED_DAYS * 86_400));
}

/** Respostas a um item, da mais antiga para a mais recente. `at` em milissegundos. */
export const itemHistory = (
  { answers }: Progress,
  id: string,
): { at: number; result: AnswerResult }[] =>
  (answers[id] ?? []).map(([at, code]) => ({ at: at * 1000, result: RESULTS[code] }));

/**
 * Junta uma sessão ao progresso. Pode chamar-se depois de cada passo, também a meio: só entra o que
 * ainda não tinha entrado. Grava primeiro o progresso e só depois a sessão.
 */
export function recordSession(
  progress: Progress,
  session: Session,
  plan: SessionPlan,
  timeZone: string,
): Progress {
  const previous = progress.lessons[plan.id];
  if (previous && session.startedAt < previous.recorded.startedAt) return progress;
  const isSame = previous?.recorded.startedAt === session.startedAt;
  const fresh = session.log.slice(isSame ? previous.recorded.entries : 0);

  const key = String(session.startedAt);
  const known = progress.sessions[key];
  const own: SessionTotals = {
    seconds: { ...known?.seconds },
    total: known?.total ?? 0,
    right: known?.right ?? 0,
  };
  const seconds = { ...progress.seconds };
  for (const entry of fresh) {
    if (entry.seconds === 0) continue;
    const day = dayOf(entry.at, timeZone);
    seconds[day] = (seconds[day] ?? 0) + entry.seconds;
    own.seconds[day] = (own.seconds[day] ?? 0) + entry.seconds;
  }

  const exercises = { ...progress.exercises };
  const answers = { ...progress.answers };
  const practiced = { ...progress.practiced };
  const first = new Set(firstAttempts(session));
  for (const entry of fresh) {
    const step = plan.steps.find(({ id }) => id === entry.step);
    if (step?.type === 'exercise' && entry.outcome !== 'skipped') {
      practiced[step.exercise] = Math.floor(entry.at / 1000);
    }
    // Uma repetição vem logo a seguir à correção: não diz nada sobre a memória.
    if (!first.has(entry)) continue;
    if (entry.outcome !== 'seen' && entry.outcome !== 'skipped') {
      exercises.total++;
      own.total++;
      if (entry.outcome !== 'wrong') {
        exercises.right++;
        own.right++;
      }
    }
    for (const [id, result] of trainedItems(entry, plan)) {
      answers[id] = [...(answers[id] ?? []), [Math.floor(entry.at / 1000), CODES[result]]];
    }
  }

  const lesson: LessonProgress = {
    doneAt: previous?.doneAt ?? null,
    bestScore: previous?.bestScore ?? null,
    runs: previous?.runs ?? 0,
    recorded: {
      startedAt: session.startedAt,
      entries: session.log.length,
      isFinished: isFinished(session),
    },
  };
  if (isFinished(session) && !(isSame && previous.recorded.isFinished)) {
    const { score, isPassed } = summarizeSession(session, plan);
    lesson.runs++;
    if (score !== null) lesson.bestScore = Math.max(lesson.bestScore ?? 0, score);
    if (isPassed !== false) lesson.doneAt ??= Math.floor(session.clock / 1000);
  }
  return {
    ...progress,
    lessons: { ...progress.lessons, [plan.id]: lesson },
    exercises,
    seconds,
    answers,
    sessions:
      own.total > 0 || Object.keys(own.seconds).length > 0
        ? { ...progress.sessions, [key]: own }
        : progress.sessions,
    practiced: recentlyPracticed(practiced),
    reviewedOn:
      plan.id === DAILY_REVIEW_ID && isFinished(session)
        ? dayOf(session.startedAt, timeZone)
        : progress.reviewedOn,
  };
}

/** Itens treinados num passo, com o resultado de cada um. */
function trainedItems(
  { step: stepId, outcome, fields }: Session['log'][number],
  plan: SessionPlan,
): [id: string, result: AnswerResult][] {
  if (outcome === 'seen' || outcome === 'skipped') return [];
  const step = plan.steps.find(({ id }) => id === stepId);
  const exercise = step?.type === 'exercise' && plan.exercises.get(step.exercise);
  if (!exercise) return [];
  const { vocab, grammar } = exercise.trains;
  return [...new Set([...vocab, ...grammar])].map((id) => {
    if (exercise.type !== 'matchPairs') return [id, outcome];
    // Trocar dois pares não quer dizer que se falharam os outros.
    const texts = plan.wordTexts.get(id) ?? [];
    const pair = exercise.pairs.findIndex(({ target }) =>
      texts.some((text) => ` ${target} `.includes(` ${text} `)),
    );
    return [id, fields[pair] ?? outcome];
  });
}
