import { recalledVocabId, type Exercise } from '@ponte/core';

/** Palavra de um exercício gerado pela revisão, ou `null` se vier do curso. */
export const recalledWord = ({ id }: Exercise): string | null => recalledVocabId(id);
