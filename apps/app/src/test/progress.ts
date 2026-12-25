import { emptyProgress, type Progress } from '@ponte/core';
import { createMemoryStorage } from '../storage/memoryStorage.ts';

const done = (startedAt = 1000) => ({
  doneAt: startedAt,
  bestScore: 1,
  runs: 1,
  recorded: { startedAt, entries: 40, isFinished: true },
});

/** Progresso com as lições feitas pelos ids, sem o prefixo da unidade: `l1`, `rev`, `test`. */
export const progressWith = (lessons: readonly string[], change: Partial<Progress> = {}) => ({
  ...emptyProgress('ro-pt-pt'),
  ...lessonsDone('a1-u01', lessons),
  ...change,
});

/** Tudo o que se faz numa unidade, pela ordem. */
export const WHOLE_UNIT = ['l1', 'l2', 'l3', 'l4', 'rev', 'test'];

export const lessonsDone = (unit: string, lessons: readonly string[] = WHOLE_UNIT) => ({
  lessons: Object.fromEntries(lessons.map((id) => [`${unit}.${id}`, done()])),
});

/** Um teste feito mas por passar. */
export const failedTest = { ...done(), doneAt: null, bestScore: 0.6 };

/** O mesmo progresso, tal como a Fase 3 o guardava. */
export const asVersion1 = ({ courseId, lessons, exercises, seconds, answers }: Progress) => ({
  version: 1,
  courseId,
  lessons,
  exercises,
  seconds,
  answers,
});

export const storageWith = (progress: Progress) =>
  createMemoryStorage({ 'progress:ro-pt-pt': progress });
