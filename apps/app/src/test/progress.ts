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
  lessons: Object.fromEntries(lessons.map((id) => [`a1-u01.${id}`, done()])),
  ...change,
});

export const storageWith = (progress: Progress) =>
  createMemoryStorage({ 'progress:ro-pt-pt': progress });
