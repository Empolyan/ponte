import type { Unit } from '../schemas/content.ts';
import type { Progress } from './progress.ts';

/** Ids de tudo o que se faz numa unidade, pela ordem: lições, revisão e teste. */
export const unitSequence = ({
  lessons,
  review,
  test,
}: Pick<Unit, 'lessons' | 'review' | 'test'>) => [...lessons, review, test].map(({ id }) => id);

export type LessonState = 'done' | 'open' | 'locked';

/**
 * Estado de cada lição de uma sequência (uma unidade, ou o curso todo). A primeira está sempre
 * aberta e cada uma abre quando a anterior fica feita. O que está feito pode sempre repetir-se.
 */
export function lessonStates(
  sequence: readonly string[],
  { lessons }: Pick<Progress, 'lessons'>,
): { id: string; state: LessonState }[] {
  const isDone = (id: string | undefined) =>
    id === undefined || (lessons[id]?.doneAt ?? null) !== null;
  return sequence.map((id, i) => ({
    id,
    state: isDone(id) ? 'done' : isDone(sequence[i - 1]) ? 'open' : 'locked',
  }));
}
