import {
  isSupportedExercise,
  recapExercise,
  type CourseLanguages,
  type SupportedExercise,
  type SupportedExerciseType,
} from '../answers/gradeExercise.ts';
import { dayOf } from '../progress/calendar.ts';
import { DAILY_REVIEW_ID, PRACTICED_DAYS, type Progress } from '../progress/progress.ts';
import type { Step, Unit, VocabItem } from '../schemas/content.ts';
import { buildPlan, type SessionPlan } from '../session/plan.ts';
import { hashText } from '../session/random.ts';
import { sessionSchema } from '../session/session.ts';
import { byRisk, dueItems, type Agenda, type ItemSchedule } from './agenda.ts';
import { recalledVocabId, recallExercise } from './recallExercise.ts';

/** Exercícios por sessão quando não se diz outra coisa. */
export const DEFAULT_REVIEW_LIMIT = 15;

/** Exercícios por sessão para um objetivo diário em minutos: 10 para 5 min, 15 para 10, 25 para 20. */
export const reviewLimit = (goalMinutes: number) =>
  Math.min(Math.max(Math.round(goalMinutes) + 5, 5), 30);

/** Uma frase já revista só volta ao fim destes dias, se der para treinar a palavra de outra maneira. */
const REST_DAYS = 7;
/** Associar pares treina muitas palavras de uma vez, mas é o mais fácil: sem limite, enchia a sessão. */
const MAX_PAIRS = 2;

export interface ReviewOptions {
  /** Unidades com tudo o que a pessoa já começou, pela ordem do curso. */
  units: readonly Unit[];
  progress: Pick<Progress, 'lessons' | 'practiced'>;
  agenda: Agenda;
  languages: CourseLanguages;
  /** Número máximo de exercícios, sem contar as repetições dos que falharem. */
  limit?: number;
  /** O que este dispositivo consegue fazer agora. Ex.: sem voz, nada de ouvir. */
  isAvailable?: (type: SupportedExerciseType) => boolean;
  /** «Rever mais»: se não houver nada em dia, adianta o que está mais perto de se esquecer. */
  isExtra?: boolean;
}

export interface DailyReview {
  /** `null` se não houver nada para rever. */
  plan: SessionPlan | null;
  /** Itens em dia que se podem rever. */
  due: number;
  /** Dos que estão em dia, quantos esta sessão treina. Os outros ficam para a seguinte. */
  covered: number;
  /** Notas em dia sem nenhum exercício que se possa fazer agora. Não contam em `due`. */
  waiting: string[];
}

interface Candidate {
  exercise: SupportedExercise;
  /** Itens desta sessão que treina. */
  items: string[];
  /** Frase que aparece, para não a repetir. */
  phrase: string;
}

/**
 * Prepara a revisão diária. Começa pelo item mais em risco e procura o exercício que, com ele, treina
 * mais itens em dia; depois passa ao seguinte que ainda falta. De duas em duas revisões, pede que a
 * palavra se escreva de memória: reconhecê-la é bem mais fácil do que dizê-la. Também pede só a
 * palavra quando as frases dela apareceram todas há poucos dias, porque essas já se sabem de cor.
 */
export function planDailyReview({
  units,
  progress,
  agenda,
  languages,
  limit = DEFAULT_REVIEW_LIMIT,
  isAvailable = () => true,
  isExtra = false,
}: ReviewOptions): DailyReview {
  const vocab = new Map(units.flatMap((unit) => unit.vocab).map((item) => [item.id, item]));
  const notes = new Set(units.flatMap((unit) => unit.grammar).map(({ id }) => id));
  const byItem = new Map<string, SupportedExercise[]>();
  for (const exercise of knownExercises(units, progress)) {
    // Falar sem ser percebido não conta (ADR-013), por isso não serve para medir a memória.
    if (exercise.type === 'speaking' || !isAvailable(exercise.type)) continue;
    for (const id of trained(exercise)) {
      const list = byItem.get(id);
      if (list) list.push(exercise);
      else byItem.set(id, [exercise]);
    }
  }

  // O que saiu do conteúdo não se pode rever.
  const due = dueItems(agenda).filter(({ id }) => vocab.has(id) || notes.has(id));
  const isPossible = ({ id }: ItemSchedule) => vocab.has(id) || byItem.has(id);
  const waiting = due.filter((item) => !isPossible(item)).map(({ id }) => id);
  const ready = due.filter(isPossible);
  const pool =
    ready.length > 0 || !isExtra
      ? ready
      : [...agenda.items.values()].filter(isPossible).sort(byRisk);

  const chosen = choose(pool, { byItem, vocab, progress, agenda, limit });
  const covered = new Set(chosen.flatMap(({ items }) => items));
  return {
    plan:
      chosen.length === 0
        ? null
        : reviewPlan(
            arrange(chosen).map(({ exercise }) => exercise),
            vocab,
            languages,
          ),
    due: ready.length,
    covered: ready.filter(({ id }) => covered.has(id)).length,
    waiting,
  };
}

/**
 * Volta a montar a revisão que ficou a meio, para a retomar com `resumeSession`. `null` se não houver
 * nenhuma, se for de outro dia ou se o conteúdo tiver mudado: nesse caso faz-se uma nova.
 */
export function restoreDailyReview(
  saved: unknown,
  {
    units,
    languages,
    now,
    timeZone,
  }: Pick<ReviewOptions, 'units' | 'languages'> & { now: number; timeZone: string },
): SessionPlan | null {
  const { data } = sessionSchema.safeParse(saved);
  if (
    data?.plan !== DAILY_REVIEW_ID ||
    data.position >= data.queue.length ||
    dayOf(data.clock, timeZone) !== dayOf(now, timeZone)
  ) {
    return null;
  }
  const vocab = new Map(units.flatMap((unit) => unit.vocab).map((item) => [item.id, item]));
  const all = new Map(units.flatMap((unit) => unit.exercises).map((entry) => [entry.id, entry]));
  const exercises: SupportedExercise[] = [];
  for (const id of new Set(data.queue)) {
    const item = vocab.get(recalledVocabId(id) ?? '');
    const exercise = item ? recallExercise(item) : all.get(id);
    if (!exercise || !isSupportedExercise(exercise)) return null;
    exercises.push(exercise);
  }
  const plan = reviewPlan(exercises, vocab, languages);
  return plan.fingerprint === data.fingerprint ? plan : null;
}

const trained = ({ trains: { vocab, grammar } }: SupportedExercise) => [
  ...new Set([...vocab, ...grammar]),
];

/** Exercícios que já apareceram em lições e revisões de unidade. Os dos testes ficam por gastar. */
function knownExercises(
  units: readonly Unit[],
  { lessons }: Pick<Progress, 'lessons'>,
): SupportedExercise[] {
  return units.flatMap(({ lessons: unitLessons, review, test, exercises }) => {
    const known = new Set<string>();
    for (const { id, steps } of [...unitLessons, review]) {
      const record = lessons[id];
      if (!record) continue;
      for (const step of record.runs > 0 ? steps : steps.slice(0, record.recorded.entries)) {
        if (step.type === 'exercise') known.add(step.exercise);
      }
    }
    for (const id of test.exercises) known.delete(id);
    return exercises.filter(isSupportedExercise).filter(({ id }) => known.has(id));
  });
}

/** À terceira vez, e daí em diante uma vez sim, outra não: primeiro reconhece-se, depois escreve-se. */
const isRecallTurn = ({ days }: ItemSchedule) => days >= 2 && days % 2 === 0;

/** A pessoa tem de se lembrar da palavra e pô-la na frase, em vez de a reconhecer. */
function isRecalled(exercise: SupportedExercise, { target, forms }: VocabItem): boolean {
  switch (exercise.type) {
    case 'translation':
      return exercise.direction === 'sourceToTarget';
    case 'wordBank':
    case 'inflection':
      return true;
    case 'fillBlanks': {
      const words = new Set([target, ...Object.values(forms)].map((text) => text.toLowerCase()));
      return exercise.blanks.some(({ answers: [answer = ''] }) => words.has(answer.toLowerCase()));
    }
    default:
      return false;
  }
}

interface ChooseOptions {
  byItem: ReadonlyMap<string, readonly SupportedExercise[]>;
  vocab: ReadonlyMap<string, VocabItem>;
  progress: Pick<Progress, 'practiced'>;
  agenda: Agenda;
  limit: number;
}

function choose(
  pool: readonly ItemSchedule[],
  { byItem, vocab, progress: { practiced }, agenda, limit }: ChooseOptions,
): Candidate[] {
  /** O que se ganha em rever cada item. O mínimo conta para os que ainda estão bem frescos. */
  const gains = new Map(pool.map(({ id, recall }) => [id, 1 - recall + 0.05]));
  const candidates = new Map<string, Candidate>();
  const candidateOf = (exercise: SupportedExercise): Candidate => {
    let candidate = candidates.get(exercise.id);
    if (!candidate) {
      const items = trained(exercise).filter((id) => gains.has(id));
      candidate = { exercise, items, phrase: phraseOf(exercise) };
      candidates.set(exercise.id, candidate);
    }
    return candidate;
  };

  let chosen: Candidate[] = [];
  const covered = new Set<string>();
  const phrases = new Set<string>();

  const daysSince = ({ exercise: { id } }: Candidate) => {
    const at = practiced[id];
    return at === undefined ? PRACTICED_DAYS : (agenda.now / 1000 - at) / 86_400;
  };
  const scoreOf = (candidate: Candidate) => {
    const {
      exercise: { type },
      items,
    } = candidate;
    const gain = items.reduce(
      (sum, item) => sum + (covered.has(item) ? 0 : (gains.get(item) ?? 0)),
      0,
    );
    const rested = Math.min(Math.max(daysSince(candidate) / PRACTICED_DAYS, 0.02), 1);
    const repeats = chosen.filter(({ exercise }) => exercise.type === type).length;
    return (gain * rested) / (1 + repeats / 3);
  };

  for (const schedule of pool) {
    const { id } = schedule;
    if (covered.has(id)) continue;
    if (chosen.length >= limit) {
      chosen = withoutRedundant(chosen);
      if (chosen.length >= limit) break;
    }
    const pairs = chosen.filter(({ exercise }) => exercise.type === 'matchPairs').length;
    const isAllowed = ({ phrase, exercise: { type } }: Candidate) =>
      !phrases.has(phrase) && (type !== 'matchPairs' || pairs < MAX_PAIRS);
    const bestOf = (exercises: readonly SupportedExercise[], minDays = 0) =>
      exercises
        .map(candidateOf)
        .filter((candidate) => isAllowed(candidate) && daysSince(candidate) >= minDays)
        .map((candidate) => ({
          candidate,
          score: scoreOf(candidate),
          // Em empate, varia de dia para dia, mas é sempre igual no mesmo dia.
          tie: hashText(`${agenda.today}:${candidate.exercise.id}`),
        }))
        .sort((a, b) => b.score - a.score || b.tie - a.tie)[0]?.candidate;
    const known = byItem.get(id) ?? [];
    const item = vocab.get(id);
    const wordOnly = item ? [recallExercise(item)] : [];
    const suited =
      item && isRecallTurn(schedule)
        ? known.filter((exercise) => isRecalled(exercise, item))
        : known;
    // Na primeira revisão voltam as frases da lição. Depois, uma de há poucos dias já se responde de
    // cor: antes de a repetir, pede-se só a palavra.
    const minDays = schedule.days > 1 ? REST_DAYS : 0;
    const best =
      bestOf(suited, minDays) ?? bestOf(wordOnly, minDays) ?? bestOf(known) ?? bestOf(wordOnly);
    // Uma nota cujas frases já apareceram todas nesta sessão fica para a próxima.
    if (!best) continue;
    chosen.push(best);
    phrases.add(best.phrase);
    for (const other of best.items) covered.add(other);
  }
  return withoutRedundant(chosen);
}

/** Tira os exercícios cujos itens os outros já treinam todos. */
function withoutRedundant(chosen: readonly Candidate[]): Candidate[] {
  const times = new Map<string, number>();
  for (const { items } of chosen) for (const id of items) times.set(id, (times.get(id) ?? 0) + 1);
  return chosen.filter(({ items }) => {
    if (items.some((id) => times.get(id) === 1)) return true;
    for (const id of items) times.set(id, (times.get(id) ?? 0) - 1);
    return false;
  });
}

/** Mantém a ordem de risco, mas evita dois exercícios seguidos do mesmo tipo sempre que dá. */
function arrange(chosen: readonly Candidate[]): Candidate[] {
  const rest = [...chosen];
  const ordered: Candidate[] = [];
  while (rest.length > 0) {
    const counts = new Map<string, number>();
    for (const { exercise } of rest)
      counts.set(exercise.type, (counts.get(exercise.type) ?? 0) + 1);
    // Um tipo que já é mais de metade do que falta tem de ir agora, ou acaba repetido no fim.
    const crowded = [...counts].find(([, count]) => count * 2 > rest.length)?.[0];
    const previous = ordered.at(-1)?.exercise.type;
    const next =
      rest.find(({ exercise: { type } }) => type === crowded && type !== previous) ??
      rest.find(({ exercise: { type } }) => type !== previous) ??
      rest[0];
    if (!next) break;
    rest.splice(rest.indexOf(next), 1);
    ordered.push(next);
  }
  return ordered;
}

/** A frase na língua-alvo, sem maiúsculas nem pontuação: a mesma pode vir em vários exercícios. */
function phraseOf(exercise: SupportedExercise): string {
  const lines = recapExercise(exercise);
  const inTarget = lines.filter(({ side }) => side === 'target');
  return (inTarget.length > 0 ? inTarget : lines)
    .map(
      ({ text }) =>
        text
          .toLowerCase()
          .match(/[\p{L}\p{M}\p{N}]+/gu)
          ?.join(' ') ?? '',
    )
    .join(' ');
}

function reviewPlan(
  exercises: readonly SupportedExercise[],
  vocab: ReadonlyMap<string, VocabItem>,
  languages: CourseLanguages,
): SessionPlan {
  const items = new Set(exercises.flatMap((exercise) => exercise.trains.vocab));
  return buildPlan({
    id: DAILY_REVIEW_ID,
    kind: 'review',
    // Como nos testes, o passo tem o id do exercício.
    steps: exercises.map(({ id }): Step => ({ id, type: 'exercise', exercise: id })),
    exercises: new Map(exercises.map((exercise) => [exercise.id, exercise])),
    passingScore: null,
    vocab: [...items].flatMap((id) => vocab.get(id) ?? []),
    languages,
  });
}
