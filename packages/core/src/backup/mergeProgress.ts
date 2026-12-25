import {
  recentlyPracticed,
  type LessonProgress,
  type Progress,
  type SessionTotals,
} from '../progress/progress.ts';

/**
 * Junta um progresso importado ao que já existe. Não perde nem duplica nada:
 *
 * - respostas: a união das duas listas;
 * - minutos e exercícios: por sessão. Uma sessão que está nos dois lados conta uma vez; sessões
 *   diferentes somam-se, mesmo que sejam do mesmo dia;
 * - lições, testes e exames: a primeira data, a melhor nota, a última e o maior número de vezes. O
 *   que está a meio neste dispositivo continua a meio.
 *
 * Se o importado não trouxer nada de novo, devolve o próprio `current`.
 */
export function mergeProgress(current: Progress, imported: Progress): Progress {
  if (current.courseId !== imported.courseId)
    throw new Error('os progressos são de cursos diferentes');
  const sessions = mergeRecords(current.sessions, imported.sessions, mergeTotals);
  const merged: Progress = {
    ...current,
    lessons: mergeRecords(current.lessons, imported.lessons, mergeLesson),
    ...totalsOf(sessions, current),
    answers: mergeRecords(current.answers, imported.answers, mergeAnswers),
    sessions,
    practiced: recentlyPracticed(mergeRecords(current.practiced, imported.practiced, Math.max)),
    reviewedOn: latest(current.reviewedOn, imported.reviewedOn),
  };
  return isSame(current, merged) ? current : merged;
}

/** Fica com a ordem do primeiro e acrescenta no fim o que só está no segundo. */
function mergeRecords<T>(
  a: Readonly<Record<string, T>>,
  b: Readonly<Record<string, T>>,
  merge: (a: T, b: T) => T,
): Record<string, T> {
  const result = new Map(Object.entries(a));
  for (const [key, value] of Object.entries(b)) {
    const existing = result.get(key);
    result.set(key, existing === undefined ? value : merge(existing, value));
  }
  return Object.fromEntries(result);
}

/** A mesma sessão nos dois lados: só pode ter avançado, por isso vale a que tem mais. */
const mergeTotals = (a: SessionTotals, b: SessionTotals): SessionTotals => ({
  seconds: mergeRecords(a.seconds, b.seconds, Math.max),
  total: Math.max(a.total, b.total),
  right: Math.max(a.right, b.right),
});

const earliest = (a: number | null, b: number | null) =>
  a === null || b === null ? (a ?? b) : Math.min(a, b);
const best = (a: number | null, b: number | null) =>
  a === null || b === null ? (a ?? b) : Math.max(a, b);

/** Dias no formato `2026-01-05`: a ordem do texto é a do calendário. */
const latest = (a: string | null, b: string | null) =>
  a === null || b === null ? (a ?? b) : a > b ? a : b;

/** A mais recente. No mesmo segundo, a melhor: assim a ordem não interessa. */
function mergeLast(a: LessonProgress['last'], b: LessonProgress['last']): LessonProgress['last'] {
  if (!a || !b) return a ?? b;
  return b.at > a.at || (b.at === a.at && b.score > a.score) ? b : a;
}

function mergeLesson(a: LessonProgress, b: LessonProgress): LessonProgress {
  const last = mergeLast(a.last, b.last);
  return {
    doneAt: earliest(a.doneAt, b.doneAt),
    bestScore: best(a.bestScore, b.bestScore),
    runs: Math.max(a.runs, b.runs),
    // Diz respeito à sessão guardada neste dispositivo, que não vem no ficheiro.
    recorded: a.recorded,
    ...(last && { last }),
  };
}

type Answers = Progress['answers'][string];

function mergeAnswers(a: Answers, b: Answers): Answers {
  // Conta quantas vezes aparece cada par, para não apagar duas respostas iguais no mesmo segundo.
  const counts = new Map<string, number>();
  for (const answer of a) counts.set(answer.join(), (counts.get(answer.join()) ?? 0) + 1);
  const missing = b.filter((answer) => {
    const left = counts.get(answer.join()) ?? 0;
    counts.set(answer.join(), left - 1);
    return left <= 0;
  });
  if (missing.length === 0) return a;
  return [...a, ...missing].sort(([atA, codeA], [atB, codeB]) => atA - atB || codeA - codeB);
}

/** Refaz os totais a partir das sessões. */
function totalsOf(
  sessions: Progress['sessions'],
  current: Progress,
): Pick<Progress, 'seconds' | 'exercises'> {
  const seconds = new Map(Object.keys(current.seconds).map((day) => [day, 0]));
  const exercises = { total: 0, right: 0 };
  for (const session of Object.values(sessions)) {
    exercises.total += session.total;
    exercises.right += session.right;
    for (const [day, value] of Object.entries(session.seconds)) {
      seconds.set(day, (seconds.get(day) ?? 0) + value);
    }
  }
  return { seconds: Object.fromEntries(seconds), exercises };
}

const isSame = (a: Progress, b: Progress) => JSON.stringify(a) === JSON.stringify(b);
