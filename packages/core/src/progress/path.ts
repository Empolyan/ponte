import type { Unit } from '../schemas/content.ts';
import type { Progress } from './progress.ts';

/**
 * Ids de tudo o que se faz numa unidade, pela ordem: lições, revisão e teste. O exame de nível fica
 * fora da sequência do curso: ver `examState`.
 */
export const unitSequence = ({
  lessons,
  review,
  test,
}: Pick<Unit, 'lessons' | 'review' | 'test'>) => [...lessons, review, test].map(({ id }) => id);

export type LessonState = 'done' | 'open' | 'locked';

/**
 * Estado de cada lição de uma sequência (uma unidade, ou o curso todo). A primeira está sempre
 * aberta e cada uma abre quando se chega ao fim da anterior, mesmo num teste que não passou: falhar
 * não tranca o curso. O que está feito pode sempre repetir-se.
 */
export function lessonStates(
  sequence: readonly string[],
  { lessons }: Pick<Progress, 'lessons'>,
): { id: string; state: LessonState }[] {
  const isDone = (id: string | undefined) =>
    id === undefined || (lessons[id]?.doneAt ?? null) !== null;
  const isFinished = (id: string | undefined) =>
    isDone(id) || (id !== undefined && (lessons[id]?.runs ?? 0) > 0);
  return sequence.map((id, i) => ({
    id,
    state: isDone(id) ? 'done' : isFinished(sequence[i - 1]) ? 'open' : 'locked',
  }));
}

/**
 * Estado do exame de um nível. Abre quando se chega ao fim da sequência do nível, como mais um teste.
 * Não entra na sequência do curso, porque lá trancaria o nível seguinte até se fazer.
 */
export const examState = (
  examId: string,
  levelSequence: readonly string[],
  progress: Pick<Progress, 'lessons'>,
): LessonState => lessonStates([...levelSequence, examId], progress).at(-1)?.state ?? 'locked';
