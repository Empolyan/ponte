import type { SupportedExercise } from '@ponte/core';

/**
 * Palavra de um exercício gerado pela revisão, ou `null` se vier do curso. O id de um gerado é o da
 * palavra com mais um pedaço (`a1-u01.v.buna.auto-recall`), e nenhum do curso começa assim.
 */
export const recalledWord = ({ id, trains: { vocab } }: SupportedExercise): string | null =>
  vocab.find((word) => id.startsWith(`${word}.`)) ?? null;
