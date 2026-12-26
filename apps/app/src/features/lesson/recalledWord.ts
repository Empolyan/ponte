import { recalledVocabId, type SupportedExercise } from '@ponte/core';

/** Palavra de um exercício gerado pela revisão, ou `null` se vier do curso. */
export const recalledWord = ({ id }: SupportedExercise): string | null => recalledVocabId(id);
