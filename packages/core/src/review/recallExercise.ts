import type { SupportedExercise } from '../answers/gradeExercise.ts';
import type { VocabItem } from '../schemas/content.ts';

const SUFFIX = '.auto-recall';

export const recallExerciseId = (vocabId: string) => `${vocabId}${SUFFIX}`;

/** Palavra de um exercício gerado, ou `null` se o exercício vier do conteúdo. */
export const recalledVocabId = (exerciseId: string) =>
  exerciseId.endsWith(SUFFIX) ? exerciseId.slice(0, -SUFFIX.length) : null;

/**
 * Exercício feito a partir de uma palavra, para quando não há outro: escrevê-la a partir da tradução.
 * A pista, com a primeira letra e o número de letras de cada palavra (`c… p… (2, 7)`), afasta os
 * sinónimos: sem ela, podia dar-se como errada uma resposta certa. Uma escolha múltipla não serve,
 * porque nada garante que as traduções de outras palavras não servem também.
 */
export function recallExercise(item: VocabItem): SupportedExercise {
  const translation = item.translations.join(' / ');
  return {
    id: recallExerciseId(item.id),
    type: 'fillBlanks',
    trains: { vocab: [item.id], grammar: [] },
    template: '{1}',
    translation,
    blanks: [{ answers: [item.target], hint: hintOf(item.target) }],
    explanation: `[[${item.target}]]: ${translation}`,
  };
}

function hintOf(text: string): string {
  const words = (text.match(/[\p{L}\p{M}\p{N}]+/gu) ?? []).map((word) => Array.from(word));
  const starts = words.map(([first = '']) => `${first}…`).join(' ');
  return `${starts} (${words.map(({ length }) => length).join(', ')})`;
}
