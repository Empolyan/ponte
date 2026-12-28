import type { Unit, VocabItem } from '../schemas/content.ts';

/**
 * As palavras das unidades, pelo id, com as formas e os exemplos que as unidades seguintes lhes juntaram.
 * `isReached` recebe o id de cada `newForms`: serve para só mostrar as que a pessoa já encontrou.
 */
export function wordsWithForms(
  units: readonly Pick<Unit, 'vocab' | 'newForms'>[],
  isReached: (id: string) => boolean = () => true,
): Map<string, VocabItem> {
  const words = new Map(units.flatMap(({ vocab }) => vocab).map((item) => [item.id, item]));
  for (const { id, item, forms, marks, examples } of units.flatMap(({ newForms }) => newForms)) {
    const word = words.get(item);
    if (!word || !isReached(id)) continue;
    words.set(item, {
      ...word,
      forms: { ...word.forms, ...forms },
      examples: [...word.examples, ...examples],
      ...(marks && { marks: { ...word.marks, ...marks } }),
    });
  }
  return words;
}
